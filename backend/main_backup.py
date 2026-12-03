
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import random

app = FastAPI(
    title="CloudTwin Backend",
    description="Cloud Infrastructure Digital Twin Simulator",
    version="2.0"
)

# Allow communication with React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Virtual server data
servers = [
    {
        "id": 1,
        "name": "Web Server",
        "cpu": 32,
        "ram": 45,
        "status": "Online"
    },
    {
        "id": 2,
        "name": "Database Server",
        "cpu": 48,
        "ram": 62,
        "status": "Online"
    },
    {
        "id": 3,
        "name": "Application Server",
        "cpu": 21,
        "ram": 38,
        "status": "Online"
    }
]

logs = ["CloudTwin backend initialized."]


def add_log(message):
    logs.insert(0, message)
    del logs[6:]


@app.get("/")
def home():
    return {
        "message": "Welcome to CloudTwin Backend!",
        "status": "Running"
    }


@app.get("/health")
def health_check():
    return {
        "backend": "Online",
        "project": "CloudTwin"
    }


# Get all virtual servers
@app.get("/servers")
def get_servers():
    return servers


# Get a particular server
@app.get("/servers/{server_id}")
def get_server(server_id: int):
    for server in servers:
        if server["id"] == server_id:
            return server

    raise HTTPException(status_code=404, detail="Server not found")


# Run resource simulation
@app.post("/simulate")
def run_simulation():
    for server in servers:
        if server["status"] == "Online":
            server["cpu"] = random.randint(15, 85)
            server["ram"] = random.randint(20, 80)
        else:
            server["cpu"] = 0
            server["ram"] = 0

    add_log("Cloud resource simulation updated.")

    return {
        "message": "Simulation completed",
        "servers": servers
    }


# Stop a virtual server
@app.post("/servers/{server_id}/stop")
def stop_server(server_id: int):
    failed_server = None

    for server in servers:
        if server["id"] == server_id:
            failed_server = server
            break

    if failed_server is None:
        raise HTTPException(status_code=404, detail="Server not found")

    if failed_server["status"] == "Offline":
        raise HTTPException(status_code=400, detail="Server is already offline")

    failed_cpu = failed_server["cpu"]
    failed_ram = failed_server["ram"]

    available = [
        server for server in servers
        if server["status"] == "Online" and server["id"] != server_id
    ]

    failed_server["status"] = "Offline"
    failed_server["cpu"] = 0
    failed_server["ram"] = 0

    add_log(f"ALERT: {failed_server['name']} failed.")

    if available:
        cpu_share = round(failed_cpu / len(available))
        ram_share = round(failed_ram / len(available))

        for server in available:
            server["cpu"] = min(server["cpu"] + cpu_share, 95)
            server["ram"] = min(server["ram"] + ram_share, 95)

        add_log("Automatic load balancing: Workload redistributed.")
    else:
        add_log("WARNING: No available servers for workload redistribution.")

    return {
        "message": "Server stopped successfully",
        "servers": servers
    }


# Recover a virtual server
@app.post("/servers/{server_id}/recover")
def recover_server(server_id: int):
    for server in servers:
        if server["id"] == server_id:
            if server["status"] == "Online":
                raise HTTPException(
                    status_code=400,
                    detail="Server is already online"
                )

            server["status"] = "Online"
            server["cpu"] = 15
            server["ram"] = 20

            add_log(f"RECOVERY: {server['name']} is back online.")
            add_log("Server recovery completed successfully.")

            return {
                "message": "Server recovered successfully",
                "server": server
            }

    raise HTTPException(status_code=404, detail="Server not found")


# Get system events and failure logs
@app.get("/logs")
def get_logs():
    return logs
