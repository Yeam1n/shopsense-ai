@echo off
cd /d "%~dp0..\apps\api"
if not exist .env copy .env.example .env >nul
if not exist node_modules call npm install
npm run dev
