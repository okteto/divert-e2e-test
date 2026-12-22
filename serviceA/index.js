import got from "got";
import express from "express";
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";

const baggageHeader = "baggage";
const app = express();
const PORT = 8080;

const { greeter } = grpc.loadPackageDefinition(
  protoLoader.loadSync("greeter.proto"),
);

// All the gRPC requests share the same connection, whatever their divert header is
const greeterClient = new greeter.Greeter(
  "serviceb:9090",
  grpc.credentials.createInsecure(),
);

function callGrpc(headers) {
  const metadata = new grpc.Metadata();
  const baggage = getBaggageHeader(headers);
  if (baggage) {
    metadata.set(baggageHeader, baggage);
  }
  const deadline = Date.now() + 5000;
  return new Promise((resolve, reject) => {
    greeterClient.Hello({}, metadata, { deadline }, (err, reply) =>
      err ? reject(err) : resolve(reply.message),
    );
  });
}

function getBaggageHeader(headers) {
  if (headers && headers[baggageHeader]) {
    return headers[baggageHeader];
  }

  return undefined;
}

function buildHeaders(headers) {
  var options = { headers: {} };
  const baggage = getBaggageHeader(headers);
  if (baggage) {
    options.headers[baggageHeader] = baggage;
    //add other headers that you might need to propagate
  }

  return options;
}

function buildTargetServiceUrl(headers) {
  // by default, route the request to the service on the current namespace.
  return `http://serviceb:8080/chain`;
}

async function callDownstreamService(headers) {
  // propagate the baggage headers to allow the receiving service to make runtime decisions
  console.log(`calling downstream service with headers:`);

  Object.keys(headers).forEach((key) => {
    console.log(`${key}: ${headers[key]}`);
  });

  const serviceUrl = buildTargetServiceUrl(headers);
  const options = buildHeaders(headers);

  console.log(
    `calling ${serviceUrl} with headers: ${JSON.stringify(options.headers)}`,
  );

  return await got(serviceUrl, options).text();
}

app.get("/", function (req, res) {
  res.send("Service A says hello!");
});

// returns the baggage header that arrives here, to check what Divert adds to it
app.get("/baggage", function (req, res) {
  res.send(getBaggageHeader(req.headers) || "none");
});

app.get("/chain", async function (req, res) {
  console.log("/chain request");

  console.log("/chain request headers:");
  Object.keys(req.headers).forEach((key) => {
    console.log(`${key}: ${req.headers[key]}`);
  });

  try {
    const data = await callDownstreamService(req.headers);
    const message = `Service A says hello from ${process.env.OKTETO_NAMESPACE}! <br />`;
    res.send(message + data);
  } catch (err) {
    console.log(err);
    res.status(500).send(err.message);
  }
});

// calls another HTTP port of service B
app.get("/admin", async function (req, res) {
  try {
    res.send(
      await got("http://serviceb:8081/admin", buildHeaders(req.headers)).text(),
    );
  } catch (err) {
    console.log(err);
    res.status(500).send(err.message);
  }
});

// calls the gRPC port of service B
app.get("/grpc", async function (req, res) {
  try {
    res.send(await callGrpc(req.headers));
  } catch (err) {
    console.log(err);
    res.status(500).send(err.message);
  }
});

app.listen(PORT, function () {
  console.log(
    `Started service-A server on %d\nCall https://servicea-${process.env.OKTETO_NAMESPACE}.${process.env.OKTETO_DOMAIN}/chain to try me out`,
    PORT,
  );
});
