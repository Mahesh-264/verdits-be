
const client = require("prom-client");

const register = new client.Registry();

register.setDefaultLabels({
    app: "verdits-backend",
    environment: process.env.NODE_ENV || "development",
});

// Default Node.js metrics: CPU, memory, event loop, etc.
client.collectDefaultMetrics({
    register,
    prefix: "verdits_",
});

// Total HTTP requests
const httpRequestsTotal = new client.Counter({
    name: "http_requests_total",
    help: "Total HTTP requests received",
    labelNames: ["method", "route", "status_code"],
    registers: [register],
});

// HTTP response duration
const httpRequestDuration = new client.Histogram({
    name: "http_request_duration_seconds",
    help: "HTTP request duration in seconds",
    labelNames: ["method", "route", "status_code"],
    buckets: [0.05, 0.1, 0.25, 0.5, 1, 2, 5],
    registers: [register],
});

// Middleware to collect HTTP metrics
function metricsMiddleware(req, res, next) {
    if (req.path === "/metrics") {
        return next();
    }

    const start = process.hrtime.bigint();

    res.on("finish", () => {
        const route = req.route?.path
            ? `${req.baseUrl || ""}${req.route.path}`
            : "unmatched";

        const labels = {
            method: req.method,
            route,
            status_code: String(res.statusCode),
        };

        const duration =
            Number(process.hrtime.bigint() - start) / 1e9;

        httpRequestsTotal.inc(labels);
        httpRequestDuration.observe(labels, duration);
    });

    next();
}

module.exports = {
    register,
    metricsMiddleware,
};
