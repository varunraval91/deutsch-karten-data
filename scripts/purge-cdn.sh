#!/usr/bin/env bash
# Clears jsDelivr's cache for the files the TV reads, so a new day's set shows up at once.
# (The TV loads via jsDelivr because raw.githubusercontent.com is blocked on the 2015 TV.)
R="varunraval91/deutsch-karten-data@main"
for f in data/today.json data/index.json $(ls data/batches/*.json); do
  curl -s -o /dev/null -w "%{http_code} $f\n" "https://purge.jsdelivr.net/gh/$R/$f"
done
