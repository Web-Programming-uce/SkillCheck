package lab.grpc;

import io.grpc.ManagedChannelBuilder;
import java.util.concurrent.TimeUnit;
import skillcheck.evaluation.v1.*;

public class Client {
    public static void main(String[] args) {
        var channel = ManagedChannelBuilder.forAddress("127.0.0.1", 9090).usePlaintext().build();
        try {
            var request = EvaluationRequest.newBuilder().setDuration(100).setFiller(40).setClarity(75).build();
            System.out.println(request);
            System.out.println(EvaluationGrpc.newBlockingStub(channel).withDeadlineAfter(5, TimeUnit.SECONDS).evaluate(request));
        } finally {
            channel.shutdownNow();
        }
    }
}
