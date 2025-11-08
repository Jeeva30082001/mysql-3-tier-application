import http from "http";
import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const PORT = process.env.PORT || 3000;

// MySQL connection details (from RDS)
const DB_HOST = process.env.DB_HOST;
const DB_USER = process.env.DB_USER;
const DB_PASSWORD = process.env.DB_PASSWORD;
const DB_NAME = process.env.DB_NAME;

if (!DB_HOST || !DB_USER || !DB_PASSWORD || !DB_NAME) {
  console.error("Missing MySQL environment variables");
  process.exit(1);
}

// Create MySQL connection pool
const pool = mysql.createPool({
  host: DB_HOST,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  connectionLimit: 10,
});

// Helper to read request body
function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Content-Type": "application/json",
  };

  if (req.method === "OPTIONS") {
    res.writeHead(200, headers);
    return res.end();
  }

  try {
    if (req.method === "GET" && req.url === "/") {
      const [rows] = await pool.query("SELECT id, task FROM tasks");
      res.writeHead(200, headers);
      return res.end(JSON.stringify(rows));
    }

    if (req.method === "POST" && req.url === "/") {
      const bodyStr = await readRequestBody(req);
      const body = JSON.parse(bodyStr);
      if (!body.task) {
        res.writeHead(400, headers);
        return res.end(JSON.stringify({ error: "Task required" }));
      }

      const [result] = await pool.query("INSERT INTO tasks (task) VALUES (?)", [
        body.task,
      ]);
      res.writeHead(200, headers);
      return res.end(
        JSON.stringify({ message: "Task added", id: result.insertId })
      );
    }

    if (req.method === "DELETE" && req.url === "/") {
      const bodyStr = await readRequestBody(req);
      const body = JSON.parse(bodyStr);
      if (!body.id) {
        res.writeHead(400, headers);
        return res.end(JSON.stringify({ error: "ID required" }));
      }

      const [result] = await pool.query("DELETE FROM tasks WHERE id = ?", [
        body.id,
      ]);

      if (result.affectedRows === 0) {
        res.writeHead(404, headers);
        return res.end(JSON.stringify({ error: "Task not found" }));
      }

      res.writeHead(200, headers);
      return res.end(JSON.stringify({ message: "Task deleted" }));
    }

    res.writeHead(405, headers);
    res.end(JSON.stringify({ error: "Method Not Allowed" }));
  } catch (err) {
    console.error("Handler error:", err);
    res.writeHead(500, headers);
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});
