import got from "got";
import express from "express";
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";

const app = express();
const baggageHeader = "baggage";
const PORT = 8080;
const ADMIN_PORT = 8081;
const GRPC_PORT = 9090;

const { greeter } = grpc.loadPackageDefinition(
  protoLoader.loadSync("greeter.proto"),
);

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

async function callDownstreamService(headers) {
  // propagate the baggage headers to allow the receiving service to make runtime decisions
  console.log(`calling downstream service with headers:`);

  Object.keys(headers).forEach((key) => {
    console.log(`${key}: ${headers[key]}`);
  });

  const options = buildHeaders(headers);
  const serviceUrl = `http://servicec:8080/chain`;
  console.log(`calling ${serviceUrl}`);
  return await got(serviceUrl, options).text();
}

app.get("/", function (req, res) {
  res.send("Service B says hello!");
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
    const message = `Service B says hello from ${process.env.OKTETO_NAMESPACE}! <br />`;
    res.send(message + data);
  } catch (err) {
    console.log(err);
    res.status(500).send(err.message);
  }
});

app.listen(PORT, function () {
  console.log("Started service-b server on %d", PORT);
});

const admin = express();

admin.get("/admin", function (req, res) {
  res.send(`Service B admin says hello from ${process.env.OKTETO_NAMESPACE}!`);
});

admin.listen(ADMIN_PORT, function () {
  console.log("Started service-b admin server on %d", ADMIN_PORT);
});

const grpcServer = new grpc.Server();

grpcServer.addService(greeter.Greeter.service, {
  Hello(call, callback) {
    callback(null, {
      message: `Service B gRPC says hello from ${process.env.OKTETO_NAMESPACE}!`,
    });
  },
});

grpcServer.bindAsync(
  `0.0.0.0:${GRPC_PORT}`,
  grpc.ServerCredentials.createInsecure(),
  function (err) {
    if (err) {
      throw err;
    }
    console.log("Started service-b gRPC server on %d", GRPC_PORT);
  },
);
