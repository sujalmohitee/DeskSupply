const store = process.env.STORE_URL ?? "http://localhost:8080";
const catalog = process.env.CATALOG_URL ?? "http://localhost:4000";
export default {
  async rewrites() { // same origin for the browser, so no CORS
    return [
      { source: "/api/store/:path*", destination: `${store}/:path*` },
      { source: "/api/catalog/:path*", destination: `${catalog}/:path*` },
    ];
  },
};
