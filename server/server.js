const path = require("path");
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const fs = require("fs");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const compression = require("compression");
const morgan = require("morgan");
const connectDB = require("./config/db");
const { protect } = require("./middleware/authMiddleware");

// ================= LOAD ENV =================
dotenv.config({ path: path.join(__dirname, ".env") });

// ================= CONNECT DB =================
connectDB();

const app = express();
const isProduction = process.env.NODE_ENV === "production";

// ✅ TRUST PROXY (IMPORTANT FOR APACHE/NGINX)
app.set("trust proxy", 1);

// ================= SECURITY HEADERS =================
app.use(
  helmet({
    // Allow inline scripts/styles used by React in same-origin serving
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

// Hide the X-Powered-By header
app.disable("x-powered-by");

// ================= CORS =================
const allowedOrigins = [
  process.env.CLIENT_URL,
  ...(isProduction
    ? []
    : ["http://localhost:8080", "http://127.0.0.1:8080"]),
].filter(Boolean);

app.use(
  cors({
    origin: function (origin, callback) {
      // In production: browser requests via same-origin (Apache proxy) have no Origin.
      // This is normal and must be allowed. In development, also allow no-origin.
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      } else {
        console.warn("❌ CORS Blocked origin:", origin);
        return callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

// ================= MIDDLEWARE =================
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(compression());

// ✅ REQUEST LOGGER
if (isProduction) {
  app.use(morgan("combined"));
} else {
  app.use(morgan("dev"));
}

// ================= RATE LIMITERS =================
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  message: { message: "Too many requests, please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5000,
  message: { message: "Too many requests, please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use("/api/", generalLimiter);

// ================= UPLOADS =================
const uploadPath = path.join(__dirname, "../uploads");

if (!fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath, { recursive: true });
}

// Public: profile images (user avatars — not sensitive)
app.use(
  "/uploads/user_images",
  express.static(path.join(uploadPath, "user_images"))
);

// Protected: KYC proofs, enrollment proofs, and loose files require auth
app.use("/uploads", protect, express.static(uploadPath));

// ================= ROOT / FRONTEND =================
if (isProduction) {
  const frontendDistPath = path.join(__dirname, "../client/dist");
  app.use(express.static(frontendDistPath));

  app.get("/", (req, res) => {
    res.sendFile(path.join(frontendDistPath, "index.html"));
  });
} else {
  app.get("/", (req, res) => {
    res.send("🚀 NAS Jewellers API Server is running in DEV mode.");
  });
}

// ================= API ROUTES =================
app.use("/api/auth", authLimiter, require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/kyc", require("./routes/kycRoutes"));
app.use("/api/live-rates", require("./routes/liveRateRoutes"));
app.use("/api/charges", require("./routes/chargesRoutes"));
app.use("/api/settings", require("./routes/settingsRoutes"));
app.use("/api/schemes", require("./routes/schemeRoutes"));
app.use("/api/scheme-types", require("./routes/schemeTypeRoutes"));
app.use("/api/enrollments", require("./routes/enrollmentRoutes"));
app.use("/api/payments", require("./routes/paymentRoutes"));
app.use("/api/redemptions", require("./routes/redemptionRoutes"));
app.use("/api/excuses", require("./routes/excuseRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/terms", require("./routes/termsRoutes"));
app.use("/api/support", require("./routes/supportRoutes"));

// ================= HEALTH =================
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", env: process.env.NODE_ENV });
});

// ================= 404 & FALLBACK =================
// Any unmatched /api routes return 404
app.use("/api", (req, res) => {
  res.status(404).json({ message: "API route not found" });
});

// Any other unmatched route (like frontend routes) should return index.html in production
if (isProduction) {
  app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "../client/dist/index.html"));
  });
}

// ================= ERROR HANDLER =================
app.use((err, req, res, next) => {
  console.error("❌ Error:", err.stack);

  res.status(err.status || 500).json({
    message: err.message || "Something went wrong",
    // Never expose stack traces in production
    ...(isProduction ? {} : { stack: err.stack }),
  });
});

// ================= START SERVER =================
const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, "127.0.0.1", () => {
  console.log(`🚀 Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
});

// ✅ GRACEFUL CRASH HANDLING (PM2 will restart)
process.on("unhandledRejection", (err) => {
  console.error("❌ Unhandled Rejection:", err);
  server.close(() => process.exit(1));
});

process.on("uncaughtException", (err) => {
  console.error("❌ Uncaught Exception:", err);
  process.exit(1);
});
