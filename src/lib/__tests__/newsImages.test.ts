import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanImage, pageImage, rssImage } from '../newsImages'

test('rssImage: media:content, media:thumbnail, enclosure, inline <img>', () => {
  assert.equal(rssImage('<item><media:content url="https://x.com/a.jpg" medium="image"/></item>'), 'https://x.com/a.jpg')
  assert.equal(rssImage('<item><media:thumbnail url="https://x.com/t.png"/></item>'), 'https://x.com/t.png')
  assert.equal(rssImage('<item><enclosure url="https://x.com/e.webp" type="image/webp" length="1"/></item>'), 'https://x.com/e.webp')
  assert.equal(rssImage('<item><content:encoded><![CDATA[<p><img src="https://x.com/i.jpg?w=800&amp;h=400"></p>]]></content:encoded></item>'), 'https://x.com/i.jpg?w=800&h=400')
  assert.equal(rssImage('<item><description>&lt;img src="https://x.com/d.jpg"&gt;</description></item>'), 'https://x.com/d.jpg')
  assert.equal(rssImage('<item><title>no picture</title></item>'), null)
})

test('pageImage: og:image in either attribute order, relative URLs, twitter fallback', () => {
  assert.equal(pageImage('<meta property="og:image" content="https://cdn.x.com/p.jpg">', 'https://x.com/a'), 'https://cdn.x.com/p.jpg')
  assert.equal(pageImage('<meta content="/img/p.jpg" property="og:image" />', 'https://x.com/news/a'), 'https://x.com/img/p.jpg')
  assert.equal(pageImage('<meta name="twitter:image" content="https://x.com/t.jpg">', 'https://x.com/a'), 'https://x.com/t.jpg')
  assert.equal(pageImage('<html></html>', 'https://x.com/a'), null)
})

test('cleanImage: https only, no logos / pixels, http upgraded', () => {
  assert.equal(cleanImage('http://x.com/a.jpg'), 'https://x.com/a.jpg')
  assert.equal(cleanImage('javascript:alert(1)'), null)
  assert.equal(cleanImage('https://x.com/static/logo.png'), null)
  assert.equal(cleanImage('https://x.com/1x1.gif'), null)
})
