package lab.soap;

import java.util.Locale;
import javax.xml.parsers.DocumentBuilderFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.core.io.ClassPathResource;
import org.springframework.ws.context.MessageContext;
import org.springframework.ws.server.endpoint.annotation.*;
import org.springframework.ws.soap.SoapMessage;
import org.springframework.ws.wsdl.wsdl11.DefaultWsdl11Definition;
import org.springframework.xml.xsd.SimpleXsdSchema;
import org.w3c.dom.Element;

@Endpoint
public class RankEndpoint {
    static final String NS = "urn:skillcheck:rank:v1";

    @Bean
    SimpleXsdSchema schema() {
        return new SimpleXsdSchema(new ClassPathResource("rank.xsd"));
    }

    @Bean
    DefaultWsdl11Definition rank(SimpleXsdSchema schema) {
        var wsdl = new DefaultWsdl11Definition();
        wsdl.setPortTypeName("RankPort");
        wsdl.setLocationUri("/ws");
        wsdl.setTargetNamespace(NS);
        wsdl.setSchema(schema);
        return wsdl;
    }

    @PayloadRoot(namespace = NS, localPart = "GetRankByScoreRequest")
    @ResponsePayload
    public Element getRank(@RequestPayload Element request, MessageContext context) throws Exception {
        var fields = request.getElementsByTagNameNS(NS, "score");
        int score;
        try {
            score = fields.getLength() == 1 ? Integer.parseInt(fields.item(0).getTextContent().trim()) : -1;
        } catch (NumberFormatException ex) {
            score = -1;
        }
        if (score < 0 || score > 100) {
            ((SoapMessage) context.getResponse()).getSoapBody()
                    .addClientOrSenderFault("Expected an integer score from 0 to 100", Locale.ENGLISH);
            return null;
        }
        var document = DocumentBuilderFactory.newInstance().newDocumentBuilder().newDocument();
        var result = document.createElementNS(NS, "GetRankByScoreResponse");
        var rank = document.createElementNS(NS, "rank");
        rank.setTextContent(score < 20 ? "IRON" : score < 40 ? "BRONZE" : score < 60 ? "SILVER"
                : score < 75 ? "GOLD" : score < 90 ? "PLATINUM" : "DIAMOND");
        result.appendChild(rank);
        return result;
    }
}
