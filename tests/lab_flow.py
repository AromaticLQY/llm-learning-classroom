"""Smoke test both viewport sizes with a real Chromium engine."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
import csv

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for w in (375,1280):
        t=browser.new_page(viewport={"width":w,"height":830})
        t.set_default_timeout(3000)
        t.goto((Path(__file__).resolve().parents[1]/"docs/index.html").as_uri())
        t.select_option('#n','100')
        t.press('#temp','Home')
        t.click('#resample')
        t.click('#lang')
        t.click('#no')
        assert '正确' in t.inner_text('[role=status]')
        assert t.evaluate('document.body.scrollWidth<=innerWidth')
        with t.expect_download() as dl: t.click('#export')
        with open(dl.value.path()) as f: data=list(csv.DictReader(f))
        assert [int(row['count']) for row in data]==[100,0,0,0]
        assert data[0]['seed']=='43'
        t.click('#pin')
        t.click('#resample')
        assert '理论概率转移量 0.0%' in t.inner_text('#compare')
        t.press('#temp','End')
        with t.expect_download() as dl: t.click('#export')
        with open(dl.value.path()) as f: rows=list(csv.DictReader(f))
        assert [x['run'] for x in rows]==['A']*4+['B']*4
        assert rows[0]['probability']!=rows[4]['probability']
        t.click('#restore')
        assert t.inner_text('#temperature')=='0.00'
        t.click('#reset')
        assert t.inner_text('#temperature')=='1.00'
        print(w,'passed')
        t.close()
    browser.close()
