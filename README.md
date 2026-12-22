# divert-e2e-test
This is a repository for testing e2e the divert feature in Okteto instances

# How does it work?
![Chain of Services via Service Discovery](ChainOfServices-Divert.png)

Service A calls service B, and service B calls service C. `okteto.serviceb.yaml` deploys only service B, and diverts it from the Shared Namespace.

| Endpoint of service A | What it calls |
| --- | --- |
| `/chain` | The HTTP API of service B (port 8080), which calls service C |
| `/admin` | Another HTTP server of service B (port 8081) |
| `/grpc` | The gRPC server of service B (port 9090) |
| `/baggage` | Nothing: it returns the `baggage` header that arrives. Service B has it too |

The integration tests of Okteto check the text of the responses, so update them if you change it.
