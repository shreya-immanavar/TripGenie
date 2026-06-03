#!/bin/bash
gunicorn --worker-class gevent -w 1 --timeout 120 app:app
