FROM golang:1.24-alpine AS build
WORKDIR /src
COPY go.mod ./
COPY *.go ./
RUN CGO_ENABLED=0 go build -ldflags="-s -w" -o /backend .

FROM gcr.io/distroless/static-debian12
COPY --from=build /backend /backend
EXPOSE 8080
ENTRYPOINT ["/backend"]
