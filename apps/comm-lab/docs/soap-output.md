# SOAP 1.1 over HTTP

GET http://127.0.0.1:8091/ws/rank.wsdl returned HTTP 200. See [captured WSDL](rank.wsdl).

POST http://127.0.0.1:8091/ws (text/xml) → HTTP 200

```xml
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><GetRankByScoreRequest xmlns="urn:skillcheck:rank:v1"><score>69</score></GetRankByScoreRequest></s:Body></s:Envelope>
```

```xml
<SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/"><SOAP-ENV:Header/><SOAP-ENV:Body><GetRankByScoreResponse xmlns="urn:skillcheck:rank:v1"><rank>GOLD</rank></GetRankByScoreResponse></SOAP-ENV:Body></SOAP-ENV:Envelope>
```

POST http://127.0.0.1:8091/ws (text/xml) → HTTP 500

```xml
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><GetRankByScoreRequest xmlns="urn:skillcheck:rank:v1"><score>101</score></GetRankByScoreRequest></s:Body></s:Envelope>
```

```xml
<SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/"><SOAP-ENV:Header/><SOAP-ENV:Body><SOAP-ENV:Fault><faultcode>SOAP-ENV:Client</faultcode><faultstring xml:lang="en">Expected an integer score from 0 to 100</faultstring></SOAP-ENV:Fault></SOAP-ENV:Body></SOAP-ENV:Envelope>
```
