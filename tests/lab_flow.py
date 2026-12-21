"""Smoke test both viewport sizes with a real Chromium engine."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
import csv
import json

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
        t.goto((Path(__file__).resolve().parents[1]/"docs/index.html").as_uri()+'#challenge')
        def visible():
            assert t.evaluate('document.body.scrollWidth<=innerWidth')
            assert t.is_visible('#challenge') and not t.is_visible('#sandbox')
        visible()
        t.click('#lock')
        assert t.is_visible('#predict')
        for i,choice in enumerate([0,0,0,1,1,1]):
            assert not t.locator('#challenge .answer-note').count()
            assert t.locator('#challenge thead th').count()==4
            t.check(f'input[name="choice"][value="{choice}"]')
            t.check('input[name="confidence"][value="95"]')
            if i in (0,3):
                t.click('#lang')
                t.click('a[href="#sandbox"]')
                t.wait_for_selector('#temp')
                t.click('a[href="#challenge"]')
                assert t.is_checked(f'input[name="choice"][value="{choice}"]')
                assert t.is_checked('input[name="confidence"][value="95"]')
            t.click('#lock')
            visible()
            if i<3:
                assert not t.is_visible('#predict')
                assert t.locator('#challenge thead th').count()==6
                t.click('#next')
        assert t.locator('#challenge details').count()==6
        assert t.locator('#challenge .stat').all_inner_texts()==['2 / 3','2 / 3','2']
        assert t.locator('#challenge details[open]').count()==1
        with t.expect_download() as evidence: t.click('#record')
        session=json.loads(Path(evidence.value.path()).read_text())
        assert [x['choice'] for x in session['trials']]==[0,0,0,1,1,1]
        assert session['trials'][3]['B']['probabilities'][1]==0
        assert session['trials'][5]['B']['probabilities'][1]>0
        assert session['confidentMisses']==2
        assert session['pairedZero']=={'target':'Housing','filtered':True,'possibleButMissing':False,'bothCorrect':False}
        assert t.locator('#contrast tbody tr').count()==2
        t.click('#again')
        assert not t.locator('input:checked').count()
        print(w,'challenge passed')
        t.close()
    browser.close()
