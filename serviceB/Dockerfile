FROM node:22-slim

WORKDIR /usr/src/app

ADD package.json .
RUN npm install

COPY index.js greeter.proto ./

EXPOSE 8080 8081 9090

CMD node index.js
