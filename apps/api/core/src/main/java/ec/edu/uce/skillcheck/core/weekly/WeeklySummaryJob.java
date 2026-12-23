package ec.edu.uce.skillcheck.core.weekly;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Runs every hour on Monday from 08:00 to 20:00. The first successful run sends the event and the
 * others find it already sent, so the later hours only act as retries. Both replicas run the job.
 */
@Component
public class WeeklySummaryJob {

    private static final Logger log = LoggerFactory.getLogger(WeeklySummaryJob.class);

    private final WeeklySummaryService service;

    public WeeklySummaryJob(WeeklySummaryService service) {
        this.service = service;
    }

    @Scheduled(
            cron = "${skillcheck.weekly-summary.cron:0 0 8-20 * * MON}",
            zone = "${skillcheck.weekly-summary.zone:America/Guayaquil}")
    public void run() {
        try {
            log.info("Weekly summary job finished: {}.", service.sendLastWeek());
        } catch (WeeklySummaryDeliveryException ex) {
            log.warn("Weekly summary job failed and will be retried: {}", ex.getMessage());
        }
    }
}
