package lab.grpc;

import static org.junit.jupiter.api.Assertions.*;
import io.grpc.*;
import io.grpc.inprocess.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import skillcheck.evaluation.v1.*;

class EvaluationTest {
    // Core ScoreCalculatorTest vectors, including both sides of the 74.5 boundary.
    @ParameterizedTest
    @CsvSource({"100,40,75,69,GOLD", "100,100,14.99,74,GOLD", "100,100,15,75,PLATINUM",
                "100,100,100,100,DIAMOND", "0,0,0,0,IRON"})
    void parity(double d, double c, double f, int score, String rank) throws Exception {
        String name = InProcessServerBuilder.generateName();
        var server = InProcessServerBuilder.forName(name).addService(new ServerApp()).build().start();
        var channel = InProcessChannelBuilder.forName(name).build();
        try {
            var reply = EvaluationGrpc.newBlockingStub(channel).evaluate(EvaluationRequest.newBuilder()
                    .setDuration(d).setFiller(c).setClarity(f).build());
            assertEquals(score, reply.getTotal());
            assertEquals(rank, reply.getRank());
        } finally {
            channel.shutdownNow();
            server.shutdownNow();
        }
    }

    @Test void tcp() throws Exception {
        var server = ServerBuilder.forPort(0).addService(new ServerApp()).build().start();
        var channel = ManagedChannelBuilder.forAddress("127.0.0.1", server.getPort()).usePlaintext().build();
        try {
            var stub = EvaluationGrpc.newBlockingStub(channel);
            var request = EvaluationRequest.newBuilder().setDuration(80).setFiller(80).setClarity(80);
            assertEquals(80, stub.evaluate(request.build()).getTotal());
            var error = assertThrows(StatusRuntimeException.class, () -> stub.evaluate(request.setDuration(101).build()));
            assertEquals(Status.Code.INVALID_ARGUMENT, error.getStatus().getCode());
        } finally {
            channel.shutdownNow();
            server.shutdownNow();
        }
    }
}
