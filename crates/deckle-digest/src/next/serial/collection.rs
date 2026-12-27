// SPDX-License-Identifier: GPL-3.0-or-later
use super::{Config, Path, esc, load, today};
use crate::render::page;
use std::fmt::Write;

pub fn collect(cfg: &Config, revision: u64, path: &Path) -> Result<(), String> {
    let run = load(cfg)?;
    if run.revision != revision {
        return Err("The serial changed. Reopen The Serial.".into());
    }
    let last = run.parts.last().ok_or("No serial scheduled.")?.date;
    if last > today() {
        return Err("The collection opens on the final date.".into());
    }
    if !path
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("epub"))
    {
        return Err("Choose an .epub file.".into());
    }
    let first = run.parts[0].date;
    let count = run.parts.len();
    let span = format!(
        "{} – {}",
        first.format("%-d %b %Y"),
        last.format("%-d %b %Y")
    );
    let cover = crate::cover::serial(&run.title, &run.author, &cfg.title, &span, count)?;
    let paper = esc(&cfg.title);
    let title = esc(&run.title);
    let author = esc(&run.author);
    let uid = uuid::Uuid::new_v4();
    let mut files=vec![
        ("mimetype".into(),b"application/epub+zip".to_vec()),
        ("META-INF/container.xml".into(),br#"<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>"#.to_vec()),
        ("OEBPS/cover.jpg".into(),cover),
        ("OEBPS/cover.xhtml".into(),page(&run.title,"<img src=\"cover.jpg\" alt=\"Collected edition\" />")),
        ("OEBPS/style.css".into(),br#"body {font-family:serif;line-height:1.48;margin:5%}img{width:100%;max-height:95vh}h1,header,footer{text-align:center}header,footer{padding:1em 0;border-block:4px double}h1{line-height:1.12}li{margin:.65em 0}a{color:inherit}p+p{text-indent:1.3em}p{margin:0}h1+p:first-letter{font-size:2em;font-weight:bold}footer{margin-top:3em}"#.to_vec())
    ];
    let mut nav = format!(
        "<header>{paper} · {span}</header><h1>{title}</h1><header>{author} · Collected edition</header><nav epub:type=\"toc\"><h2>Contents</h2><ol>"
    );
    let mut manifest = String::new();
    let mut spine = String::new();
    for (i, part) in run.parts.iter().enumerate() {
        let n = i + 1;
        let heading = if part.source.is_empty() {
            esc(&part.heading)
        } else {
            format!("{} · {}", esc(&part.source), esc(&part.heading))
        };
        let date = part.date.format("%-d %B %Y");
        write!(
            nav,
            "<li><a href=\"part{n}.xhtml\">{heading} · {date}</a></li>"
        )
        .unwrap();
        write!(
            manifest,
            "<item id=\"p{n}\" href=\"part{n}.xhtml\" media-type=\"application/xhtml+xml\"/>"
        )
        .unwrap();
        write!(spine, "<itemref idref=\"p{n}\"/>").unwrap();
        let mut body = format!("<header>Part {n} of {count} · {date}</header><h1>{heading}</h1>");
        for line in &part.paragraphs {
            write!(body, "<p>{}</p>", esc(line)).unwrap();
        }
        if n == count {
            write!(
                body,
                "<footer><strong>The End</strong><br/>Collected from {paper}<br/>{span}</footer>"
            )
            .unwrap();
        }
        files.push((format!("OEBPS/part{n}.xhtml"), page(&part.heading, &body)));
    }
    nav.push_str("</ol></nav>");
    files.push(("OEBPS/nav.xhtml".into(), page("Contents", &nav)));
    let opf = format!(
        r#"<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="uid">urn:uuid:{uid}</dc:identifier><dc:title>{title} — Collected edition</dc:title>
<dc:creator>{author}</dc:creator><dc:language>en</dc:language><dc:publisher>{paper}</dc:publisher>
<meta property="dcterms:modified">{last}T00:00:00Z</meta><meta name="cover" content="jacket"/></metadata>
<manifest><item id="jacket" href="cover.jpg" properties="cover-image" media-type="image/jpeg"/>
<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>
<item id="style" href="style.css" media-type="text/css"/>
<item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/>{manifest}</manifest>
<spine><itemref idref="cover"/><itemref idref="nav"/>{spine}</spine></package>"#
    );
    files.push(("OEBPS/content.opf".into(), opf.into_bytes()));
    let dir = path.parent().ok_or("Choose a destination folder.")?;
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let temp = tempfile::NamedTempFile::new_in(dir).map_err(|e| e.to_string())?;
    crate::epub::write(temp.path(), &files)?;
    temp.persist_noclobber(path)
        .map_err(|e| format!("Choose a new filename. {}", e.error))?;
    Ok(())
}
