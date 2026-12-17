package lab.grpc;

import io.grpc.ServerBuilder;
import io.grpc.Status;
import io.grpc.stub.StreamObserver;
import java.math.BigDecimal;
import java.math.RoundingMode;
import skillcheck.evaluation.v1.*;

public class ServerApp extends EvaluationGrpc.EvaluationImplBase {
    public static void main(String[] args) throws Exception {
        ServerBuilder.forPort(9090).addService(new ServerApp()).build().start().awaitTermination();
    }

    private static boolean valid(double value) {
        return value >= 0 && value <= 100;
    }

    @Override
    public void evaluate(EvaluationRequest request, StreamObserver<EvaluationReply> observer) {
        if (!request.hasDuration() || !request.hasFiller() || !request.hasClarity()
                || !valid(request.getDuration()) || !valid(request.getFiller()) || !valid(request.getClarity())) {
            observer.onError(Status.INVALID_ARGUMENT.withDescription("Expected three scores in [0,100]").asRuntimeException());
            return;
        }
        int total = BigDecimal.valueOf(request.getDuration()).multiply(BigDecimal.valueOf(30))
                .add(BigDecimal.valueOf(request.getFiller()).multiply(BigDecimal.valueOf(40)))
                .add(BigDecimal.valueOf(request.getClarity()).multiply(BigDecimal.valueOf(30)))
                .movePointLeft(2).setScale(0, RoundingMode.HALF_UP).intValueExact();
        String rank = total < 20 ? "IRON" : total < 40 ? "BRONZE" : total < 60 ? "SILVER"
                : total < 75 ? "GOLD" : total < 90 ? "PLATINUM" : "DIAMOND";
        observer.onNext(EvaluationReply.newBuilder().setTotal(total).setRank(rank).build());
        observer.onCompleted();
    }
}
