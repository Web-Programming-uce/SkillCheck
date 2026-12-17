package lab.soap;

import static org.springframework.ws.test.server.RequestCreators.withPayload;
import static org.springframework.ws.test.server.ResponseMatchers.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.ws.test.server.MockWebServiceClient;
import org.springframework.xml.transform.StringSource;

@SpringBootTest
class RankTest {
    @Autowired ApplicationContext context;

    private StringSource request(int score) {
        return new StringSource("<GetRankByScoreRequest xmlns='urn:skillcheck:rank:v1'><score>"
                + score + "</score></GetRankByScoreRequest>");
    }

    @ParameterizedTest
    @CsvSource({"0,IRON","20,BRONZE","40,SILVER","69,GOLD","75,PLATINUM","100,DIAMOND"})
    void valid(int score, String rank) {
        MockWebServiceClient.createClient(context).sendRequest(withPayload(request(score)))
                .andExpect(payload(new StringSource("<GetRankByScoreResponse xmlns='urn:skillcheck:rank:v1'><rank>"
                        + rank + "</rank></GetRankByScoreResponse>")));
    }

    @ParameterizedTest
    @ValueSource(ints = {-1,101})
    void invalid(int score) {
        MockWebServiceClient.createClient(context).sendRequest(withPayload(request(score))).andExpect(clientOrSenderFault());
    }
}
