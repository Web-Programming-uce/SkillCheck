# Following GetRankByScore through the [captured contract](rank.wsdl)

1. **types** embeds rank.xsd. The request wraps `<xs:element name="score" type="xs:int"/>`.
   The endpoint applies the 0–100 business rule and sends a client fault outside that range.
2. **message** connects a logical input to XML through
   `<wsdl:part element="tns:GetRankByScoreRequest" name="GetRankByScoreRequest">`.
   The response part points to GetRankByScoreResponse, whose rank is a string.
3. **portType** names the abstract interface `<wsdl:portType name="RankPort">`.
   Its `<wsdl:operation name="GetRankByScore">` pairs the input and output messages.
4. **binding** maps RankPort to SOAP 1.1 over HTTP with
   `<soap:binding style="document" transport="http://schemas.xmlsoap.org/soap/http"/>`.
   Both directions use `<soap:body use="literal"/>`, so the body matches the schema.
5. **service** publishes `<wsdl:service name="RankPortService">`.
   The port uses RankPortSoap11 with `<soap:address location="/ws"/>`.
   Resolve it against the server origin and POST to http://127.0.0.1:8091/ws.
   See the [success and fault envelopes](soap-output.md).
