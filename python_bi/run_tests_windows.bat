@echo off
cd /d "%~dp0"
python -m unittest tests\test_zfw_analytics.py -v
pause
