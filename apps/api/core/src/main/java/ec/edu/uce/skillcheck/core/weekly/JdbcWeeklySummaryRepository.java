package ec.edu.uce.skillcheck.core.weekly;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * JDBC adapter of {@link WeeklySummaryRepository}. Event identifiers share {@code processed_events}
 * with the billing webhooks; the {@code weekly-practice-summary:} prefix keeps them apart.
 */
@Repository
public class JdbcWeeklySummaryRepository implements WeeklySummaryRepository {

    private final JdbcTemplate jdbcTemplate;

    public JdbcWeeklySummaryRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public List<WeeklySummaryEvent.Learner> findOptedIn(Instant from, Instant to) {
        return jdbcTemplate.query(
                """
                SELECT p.user_id, p.weekly_report_opt_in, count(a.id) AS attempts,
                       round(avg(s.total))::int AS average_score
                FROM user_preferences p
                LEFT JOIN attempts a ON a.user_id = p.user_id AND a.created_at >= ? AND a.created_at < ?
                LEFT JOIN scores s ON s.attempt_id = a.id
                WHERE p.weekly_report_opt_in
                GROUP BY p.user_id, p.weekly_report_opt_in
                ORDER BY p.user_id
                """,
                (resultSet, rowNumber) -> new WeeklySummaryEvent.Learner(
                        resultSet.getString("user_id"),
                        resultSet.getBoolean("weekly_report_opt_in"),
                        resultSet.getInt("attempts"),
                        resultSet.getObject("average_score", Integer.class)),
                Timestamp.from(from),
                Timestamp.from(to));
    }

    @Override
    public boolean claim(String eventId, String type) {
        return jdbcTemplate.update(
                """
                INSERT INTO processed_events (event_id, type)
                VALUES (?, ?)
                ON CONFLICT (event_id) DO NOTHING
                """,
                eventId,
                type) > 0;
    }
}
