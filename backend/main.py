
import os
import random
from contextlib import asynccontextmanager

import mysql.connector
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "port": int(os.getenv("DB_PORT", "3306")),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASSWORD", ""),
    "database": os.getenv("DB_NAME", "cloudtwin_db"),
    "ssl_ca": os.getenv("DB_SSL_CA", "isrgrootx1.pem"),
    "ssl_verify_cert": True,
}

MAX_LOG_RECORDS = 1000
FETCH_LOG_RECORDS = 500


def get_connection():
    return mysql.connector.connect(**DB_CONFIG)


def initialize_database():
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS servers (
                id INT PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                cpu INT NOT NULL DEFAULT 0,
                ram INT NOT NULL DEFAULT 0,
                status ENUM('Online', 'Offline') NOT NULL DEFAULT 'Online',
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    ON UPDATE CURRENT_TIMESTAMP
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS logs (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                message VARCHAR(255) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        cursor.execute("SELECT COUNT(*) FROM servers")

        if cursor.fetchone()[0] == 0:
            cursor.executemany(
                """
                INSERT INTO servers (id, name, cpu, ram, status)
                VALUES (%s, %s, %s, %s, %s)
                """,
                [
                    (1, "Web Server", 32, 45, "Online"),
                    (2, "Database Server", 48, 62, "Online"),
                    (3, "Application Server", 21, 38, "Online"),
                ],
            )

        cursor.execute("SELECT COUNT(*) FROM logs")

        if cursor.fetchone()[0] == 0:
            cursor.execute(
                "INSERT INTO logs (message) VALUES (%s)",
                ("CloudTwin MySQL database initialized.",),
            )

        connection.commit()

    finally:
        cursor.close()
        connection.close()


def add_log(message: str):
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "INSERT INTO logs (message) VALUES (%s)",
            (message,),
        )

        cursor.execute("""
            DELETE FROM logs
            WHERE id NOT IN (
                SELECT id FROM (
                    SELECT id
                    FROM logs
                    ORDER BY id DESC
                    LIMIT %s
                ) AS recent_logs
            )
        """, (MAX_LOG_RECORDS,))

        connection.commit()

    finally:
        cursor.close()
        connection.close()


def fetch_servers():
    connection = get_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT id, name, cpu, ram, status
            FROM servers
            ORDER BY id
        """)
        return cursor.fetchall()

    finally:
        cursor.close()
        connection.close()


def fetch_logs():
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            SELECT message
            FROM logs
            ORDER BY id DESC
            LIMIT %s
        """, (FETCH_LOG_RECORDS,))

        return [row[0] for row in cursor.fetchall()]

    finally:
        cursor.close()
        connection.close()


def update_server(server_id, cpu=None, ram=None, status=None):
    fields = []
    values = []

    if cpu is not None:
        fields.append("cpu = %s")
        values.append(cpu)

    if ram is not None:
        fields.append("ram = %s")
        values.append(ram)

    if status is not None:
        fields.append("status = %s")
        values.append(status)

    if not fields:
        return

    values.append(server_id)

    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            f"UPDATE servers SET {', '.join(fields)} WHERE id = %s",
            tuple(values),
        )
        connection.commit()

    finally:
        cursor.close()
        connection.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize_database()
    yield


app = FastAPI(
    title="CloudTwin Backend",
    description="Cloud Infrastructure Digital Twin Simulator with MySQL storage",
    version="3.0",
    lifespan=lifespan,
    telemetry={
        "logs": False,
        "tracing": False,
        "metrics": False,
    },
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://cloudtwin.netlify.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "Welcome to CloudTwin Backend!",
        "status": "Running",
    }


@app.get("/health")
def health_check():
    try:
        connection = get_connection()
        connection.close()

        return {
            "backend": "Online",
            "database": "Connected",
            "project": "CloudTwin",
        }

    except mysql.connector.Error as exc:
        raise HTTPException(
            status_code=503,
            detail=f"MySQL connection failed: {exc}",
        )


@app.get("/servers")
def get_servers():
    return fetch_servers()


@app.get("/servers/{server_id}")
def get_server(server_id: int):
    for server in fetch_servers():
        if server["id"] == server_id:
            return server

    raise HTTPException(
        status_code=404,
        detail="Server not found",
    )


@app.post("/simulate")
def run_simulation():
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("SELECT id, status FROM servers")
        rows = cursor.fetchall()

        for server_id, status in rows:
            if status == "Online":
                cursor.execute(
                    """
                    UPDATE servers
                    SET cpu = %s, ram = %s
                    WHERE id = %s
                    """,
                    (
                        random.randint(15, 85),
                        random.randint(20, 80),
                        server_id,
                    ),
                )
            else:
                cursor.execute(
                    """
                    UPDATE servers
                    SET cpu = 0, ram = 0
                    WHERE id = %s
                    """,
                    (server_id,),
                )

        connection.commit()

    finally:
        cursor.close()
        connection.close()

    add_log("Cloud resource simulation updated.")

    return {
        "message": "Simulation completed",
        "servers": fetch_servers(),
    }


@app.post("/servers/{server_id}/stop")
def stop_server(server_id: int):
    all_servers = fetch_servers()

    failed = next(
        (s for s in all_servers if s["id"] == server_id),
        None,
    )

    if failed is None:
        raise HTTPException(
            status_code=404,
            detail="Server not found",
        )

    if failed["status"] == "Offline":
        raise HTTPException(
            status_code=400,
            detail="Server is already offline",
        )

    available = [
        s for s in all_servers
        if s["status"] == "Online" and s["id"] != server_id
    ]

    update_server(
        server_id,
        cpu=0,
        ram=0,
        status="Offline",
    )

    add_log(f"ALERT: {failed['name']} failed.")

    if available:
        cpu_share = round(failed["cpu"] / len(available))
        ram_share = round(failed["ram"] / len(available))

        for server in available:
            update_server(
                server["id"],
                cpu=min(server["cpu"] + cpu_share, 95),
                ram=min(server["ram"] + ram_share, 95),
            )

        add_log(
            "Automatic load balancing: Workload redistributed."
        )
    else:
        add_log(
            "WARNING: No available servers for workload redistribution."
        )

    return {
        "message": "Server stopped successfully",
        "servers": fetch_servers(),
    }


@app.post("/servers/{server_id}/recover")
def recover_server(server_id: int):
    all_servers = fetch_servers()

    server = next(
        (s for s in all_servers if s["id"] == server_id),
        None,
    )

    if server is None:
        raise HTTPException(
            status_code=404,
            detail="Server not found",
        )

    if server["status"] == "Online":
        raise HTTPException(
            status_code=400,
            detail="Server is already online",
        )

    update_server(
        server_id,
        cpu=15,
        ram=20,
        status="Online",
    )

    add_log(f"RECOVERY: {server['name']} is back online.")
    add_log("Server recovery completed successfully.")

    recovered_server = next(
        s for s in fetch_servers()
        if s["id"] == server_id
    )

    return {
        "message": "Server recovered successfully",
        "server": recovered_server,
    }


@app.get("/logs")
def get_logs():
    return fetch_logs()
