# CloudTwin – Digital Twin Cloud Simulator

CloudTwin is a web-based cloud infrastructure simulator that creates virtual servers to monitor CPU and RAM usage, simulate server failures, and demonstrate server recovery and workload redistribution through an interactive dashboard.

## Key Features

- Automatic CPU and RAM usage simulation
- Virtual Web, Application, and Database Servers
- Server Failure and Recovery Simulation
- Simulated Load Redistribution
- Infrastructure Health Monitoring
- Performance Analytics Dashboard
- CSV Report Export

## Technologies Used

- **Frontend:** React.js, JavaScript, CSS
- **Backend:** Python, FastAPI
- **Database:** TiDB Cloud (MySQL-compatible)
- **Deployment:** Netlify, Render
- **Version Control:** Git, GitHub

## System Architecture

```text
          USER
            |
            v
     REACT FRONTEND
        (Netlify)
            |
            v
     FASTAPI BACKEND
        (Render)
            |
            v
       TIDB CLOUD
        (Database)
            |
            v
     UPDATED SERVER DATA
            |
            v
      REACT DASHBOARD
```

**Data Flow:** User → React Frontend → FastAPI Backend → TiDB Cloud → Dashboard.

## How It Works

1. The user accesses the CloudTwin dashboard.
2. The frontend communicates with the backend through APIs.
3. The backend handles server simulation and management operations.
4. Server information and event logs are stored in TiDB Cloud.
5. The dashboard displays updated resource usage, server status, and analytics.

## Virtual Servers

- Web Server
- Application Server
- Database Server

## Live Demo

**Website:** https://cloudtwin.netlify.app/

## Future Enhancements

- Integration with real cloud platforms
- Machine learning-based workload prediction
- Advanced server failure analysis
- Improved cloud resource and cost estimation

## Note

CloudTwin is developed for educational and demonstration purposes. CPU/RAM values, server operations, workload redistribution, and estimated costs are simulated. It does not directly manage real cloud-provider infrastructure.
