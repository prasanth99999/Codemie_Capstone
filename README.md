# Codemie_Capstone

Demo Practice

## Simple To-Do List

A small Angular and Java Spring Boot application. Add tasks, mark them complete, and delete them. Tasks are stored in the backend's memory and are lost when it restarts; there is no database.

## Requirements

- Java 17 or later (set `JAVA_HOME` to the JDK)
- Node.js and npm compatible with the Angular version in `frontend/package.json`
- Internet access for the first dependency download

## Run

Open two terminals in this folder. In the first:

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

In the second:

```powershell
cd frontend
npm.cmd install
npm.cmd start
```

Open http://localhost:4200. Angular forwards `/api` requests to Spring Boot on port 8080. Keep both terminals running. On systems where `npm` works directly, use `npm` instead of `npm.cmd`; on macOS/Linux use `./mvnw` instead of `.\mvnw.cmd`.

## Test

```powershell
cd backend
.\mvnw.cmd test
```

```powershell
cd frontend
npm.cmd test
npm.cmd run build
```
