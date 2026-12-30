@echo off
setlocal
cd /d "%~dp0ai-service"
if not exist ".venv\Scripts\python.exe" (
  echo Run the original start.bat first to create the Python environment.
  pause
  exit /b 1
)
.venv\Scripts\python.exe -m pip install "Pillow>=11.3,<14.0" "transformers>=4.45,<5" "torch>=2.2"
if errorlevel 1 (echo Dependency installation failed. & pause & exit /b 1)
.venv\Scripts\python.exe setup_visual_model.py
if errorlevel 1 (echo Model setup failed. Exact/local image matching can still work if Pillow is installed. & pause & exit /b 1)
echo Setup complete. Restart the original start.bat services.
pause