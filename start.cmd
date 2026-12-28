@echo off
title Beach Tracks
node "%~dp0server.js"
if errorlevel 1 pause
