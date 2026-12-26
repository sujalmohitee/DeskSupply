# Desk Supply: two backends, one storefront

Next.js (web) -> Spring Boot (auth, orders, payments) and Fastify (search, recommendations) -> MongoDB.

## Run
    docker compose up
Open http://localhost:3000. The first start downloads dependencies, so give it a few minutes.

## Design notes (useful in interviews)
- Idempotency key: retrying checkout never creates a second order.
- Atomic stock update stops overselling. Prices are read on the server.
- If the catalog service is down, sign-in and checkout APIs still run.
- Trade-off: both services share one database. Strict microservices give each its own and sync by events.

## Not included yet
Real payment gateway (e.g. Razorpay test mode), tests (JUnit5), order history screen, admin,
recovery for orders left PENDING by a crash (MongoDB transactions would fix this).
