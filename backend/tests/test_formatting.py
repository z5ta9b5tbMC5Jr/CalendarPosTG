# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""test_formatting — CalendarPosTG.

Desenvolvido por: Bypass-dev
"""

from telethon.tl import types as tl

from calendarpos.telegram.formatting import is_safe_url, parse_html, utf16_length


def test_basic_entities():
    text, ents = parse_html("<b>Olá</b> <i>mundo</i> <tg-spoiler>segredo</tg-spoiler>")
    assert text == "Olá mundo segredo"
    kinds = [type(e) for e in ents]
    assert kinds == [tl.MessageEntityBold, tl.MessageEntityItalic, tl.MessageEntitySpoiler]
    assert (ents[2].offset, ents[2].length) == (10, 7)


def test_emoji_offsets_are_utf16():
    text, ents = parse_html("😀 <b>x</b>")
    assert text == "😀 x"
    assert ents[0].offset == 3  # emoji conta como 2 unidades UTF-16
    assert utf16_length(text) == 4


def test_unknown_tags_are_stripped_and_scripts_become_text():
    text, ents = parse_html('<script>alert(1)</script><img src=x onerror=y><b onclick="z">ok</b>')
    assert "alert(1)" in text  # vira texto inofensivo, nunca código
    assert all(not isinstance(e, tl.MessageEntityTextUrl) for e in ents)
    assert isinstance(ents[0], tl.MessageEntityBold)


def test_unsafe_links_are_dropped():
    _, ents = parse_html('<a href="javascript:alert(1)">x</a><a href="https://t.me/x">y</a>')
    urls = [e.url for e in ents if isinstance(e, tl.MessageEntityTextUrl)]
    assert urls == ["https://t.me/x"]
    assert not is_safe_url("file:///etc/passwd")
    assert not is_safe_url("https://")


def test_pre_with_language_and_blockquote():
    text, ents = parse_html('<pre><code class="language-python">print(1)</code></pre>\n<blockquote>cit</blockquote>')
    pre = next(e for e in ents if isinstance(e, tl.MessageEntityPre))
    assert pre.language == "python"
    assert any(isinstance(e, tl.MessageEntityBlockquote) for e in ents)
    assert text.startswith("print(1)")


def test_malformed_html_is_tolerated():
    text, ents = parse_html("<b>abc<i>def</b>ghi")
    assert text == "abcdefghi"
    assert len(ents) == 2


def test_entities_escape():
    text, _ = parse_html("a &lt;b&gt; &amp; c")
    assert text == "a <b> & c"
