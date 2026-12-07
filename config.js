// Database settings
module.exports = {
  db: {
    host: "localhost",
    port: 5432,
    user: "postgres",
    password: "postgres123",
    database: "library_db",
  },
  // MoMo sandbox keys
  momo: {
    baseUrl: "https://sandbox.momodeveloper.mtn.com",
    subscriptionKey: "4f9c2b7e81d04a6f9a3e5c1d7b2f8e60",
    apiUser: "8d3f1a52-6c2e-4b9a-9f7d-2e1c5a8b3d40",
    apiKey: "c71e9a04b6d24f2a8e5b3c9d1f7a6e28",
    environment: "sandbox",
  },
  borrowFee: 500,
  port: 3000,
};
