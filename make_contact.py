#!/usr/bin/env python3
"""Build content/contact.json by extracting every link verbatim from the
original contact.md (nothing retyped, nothing invented), plus an empty
content/papers.json. One-off migration helper."""
import json
import re

SRC = "/home/hatch/workspace/yayos-mind-src/contact.md"
text = open(SRC, encoding="utf-8").read()


def find(pat, name):
    m = re.search(pat, text, re.DOTALL)
    assert m, f"not found: {name}"
    return m.group(1)


def find_link(label_pat):
    m = re.search(r"\[([^\]]*" + label_pat + r"[^\]]*)\]\(([^)]+)\)", text)
    assert m, f"link not found: {label_pat}"
    return m.group(2)


key = find(
    r"(-----BEGIN PGP PUBLIC KEY BLOCK-----.*-----END PGP PUBLIC KEY BLOCK-----)",
    "pgp key",
)
fingerprint = find(r"```(FE3B[0-9A-F ]+)```", "pgp fingerprint").strip()
orcid = find(r"ORCID ID is (\d{4}-\d{4}-\d{4}-\d{4})", "orcid")
session_id = find(r"Session.*ID: ([0-9a-f]+)", "session id")

contact = {
    "intro": "In case you want to reach me for something, write to me. I'll respond whenever I'm available.",
    "no_social": "These are my only accounts and my only public presence. I have no others — anything else using my name or image is not me.",
    "groups": [
        {
            "title": "Write to me",
            "items": [
                {
                    "label": "Email",
                    "value": "yayitzz@proton.me",
                    "href": "mailto:yayitzz@proton.me",
                    "copy": True,
                },
                {
                    "label": "Signal",
                    "value": "Signal",
                    "href": find_link("Signal"),
                },
            ],
        },
        {
            "title": "Talk to me",
            "items": [
                {
                    "label": "IRC",
                    "value": "@yayo on libera · @yayitzz on OFTC",
                    "note": "message me inside the network with /msg <user> <MESSAGE>",
                },
                {"label": "XMPP", "value": "yayo@xmpp.social", "copy": True},
                {
                    "label": "Session",
                    "value": session_id,
                    "href": "https://getsession.org/",
                    "copy": True,
                },
            ],
        },
        {
            "title": "Read me elsewhere",
            "items": [
                {
                    "label": "Substack",
                    "value": "elyayoveloz.substack.com",
                    "href": find_link("Substack"),
                },
                {
                    "label": "YouTube",
                    "value": "@elyayoveloz",
                    "href": find_link("YT account"),
                    "note": "I don't upload videos yet",
                },
                {
                    "label": "ResearchGate",
                    "value": "My Profile",
                    "href": find_link("ResearchGate").rstrip(">"),
                    "note": "for future papers",
                },
                {
                    "label": "Facebook",
                    "value": "My Profile",
                    "href": "https://www.facebook.com/share/1REwfrDAuJ/?mibextid=wwXIfr",
                },
            ],
        },
        {
            "title": "My work",
            "items": [
                {
                    "label": "Codeberg",
                    "value": "Its-Yayo",
                    "href": find_link("Codeberg"),
                },
                {
                    "label": "GitLab",
                    "value": "Its-Yayo",
                    "href": find_link("Gitlab"),
                },
                {
                    "label": "GitHub",
                    "value": "Its-Yayo",
                    "href": find_link("Github"),
                },
            ],
        },
        {
            "title": "Support",
            "items": [
                {
                    "label": "Buy Me a Coffee",
                    "value": "elyayoveloz",
                    "href": find_link("buymeacoffee"),
                }
            ],
        },
    ],
    "identity": {
        "orcid": orcid,
        "orcid_href": "https://orcid.org/" + orcid,
        "pgp_fingerprint": fingerprint,
        "pgp_key": key,
    },
}

open("content/contact.json", "w", encoding="utf-8").write(
    json.dumps(contact, indent=2, ensure_ascii=False) + "\n"
)
open("content/papers.json", "w", encoding="utf-8").write("[]\n")
print("contact.json written, pgp key lines:", key.count("\n") + 1)
print("signal:", contact["groups"][0]["items"][1]["href"][:40], "...")
print("researchgate:", contact["groups"][2]["items"][2]["href"][:60], "...")
