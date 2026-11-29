"""Production storage-only publisher. No long-lived credentials; only a GitHub job OIDC token."""
import base64, hashlib, json, os, pathlib, struct, urllib.error, urllib.parse, urllib.request, zlib, sys
ROOT = pathlib.Path(__file__).resolve().parent
LIMIT = 2_000_000
ENDPOINT = "https://rtumpdvpbauuzionvphy.supabase.co/functions/v1/tyc-club-publisher-prod"
AUDIENCE = "tyc-club-publisher-prod"
ALLOWED_HOSTS = {"earthquake.usgs.gov", "cdn.marvel.com", "upload.wikimedia.org", "image.tmdb.org", "images.unsplash.com"}
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None
def image_bytes(spec):
    if not isinstance(spec,dict) or len(spec)!=1:
        raise ValueError("Invalid image source")
    if "file" in spec:
        root=(ROOT/"images").resolve()
        candidate=(root/spec["file"]).resolve()
        if root not in candidate.parents or not candidate.is_file():raise ValueError("Image must be under images/")
        if candidate.stat().st_size>LIMIT:raise ValueError("Image exceeds 2 MB")
        return candidate.read_bytes()
    if "url" in spec:
        u=urllib.parse.urlparse(spec["url"])
        if u.scheme!="https" or u.hostname not in ALLOWED_HOSTS or u.username or u.password or u.port not in (None,443):
            raise ValueError("Image host not approved")
        opener=urllib.request.build_opener(NoRedirect())
        request=urllib.request.Request(spec["url"],headers={"User-Agent":"TYC-Content-Publisher/1.0"})
        with opener.open(request,timeout=20) as r:
            if not r.headers.get_content_type() in ("image/png","image/jpeg","image/webp"):raise ValueError("Unsupported image type")
            return r.read(LIMIT+1)
    raise ValueError("Unsupported image source")
def valid_image(b):
    return (b.startswith(b"\x89PNG\r\n\x1a\n") and b[-8:-4]==b"IEND") or (b.startswith(b"\xff\xd8\xff") and b.endswith(b"\xff\xd9")) or (len(b)>=20 and b[:4]==b"RIFF" and b[8:12]==b"WEBP" and int.from_bytes(b[4:8],"little")==len(b)-8)
def main():
    m=json.loads((ROOT/"prod-request.json").read_text(encoding="utf-8"))
    smoke=m=={"smoke_test": True}
    if not smoke and set(m)!={"id","title","body","category","image"}:raise ValueError("Invalid manifest fields")
    if not smoke:
        img=image_bytes(m.pop("image"))
        if not img or len(img)>LIMIT or not valid_image(img):raise ValueError("Invalid or oversized image")
    # Check anonymous requests fail without sending any post data.
    try:
        urllib.request.urlopen(urllib.request.Request(ENDPOINT,data=b"{}",headers={"Content-Type":"application/json"},method="POST"),timeout=15)
        raise RuntimeError("Unauthenticated request unexpectedly accepted")
    except urllib.error.HTTPError as e:
        if e.code not in (401,403):raise RuntimeError("Authentication smoke test failed: "+str(e.code))
    u=os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"]
    req=urllib.request.Request(u+("&" if "?" in u else "?")+urllib.parse.urlencode({"audience":AUDIENCE}),headers={"Authorization":"Bearer "+os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    with urllib.request.urlopen(req,timeout=15) as r:token=json.load(r)["value"]
    print("::add-mask::"+token,flush=True)
    # Safe diagnostics: never print the token, signature, or personal claims.
    part=token.split(".")[1]
    claim=json.loads(base64.urlsafe_b64decode(part+"="*(-len(part)%4)))
    expected={"repository":"edwardhyl1989-design/theyoungclub-website","repository_id":"1466948374","repository_owner_id":"359659113","actor_id":"359659113","ref":"refs/heads/main","workflow_ref":"edwardhyl1989-design/theyoungclub-website/.github/workflows/tyc-club-publisher-prod.yml@refs/heads/main"}
    print("OIDC claim matches: "+json.dumps({k:str(claim.get(k))==v for k,v in expected.items()}))
    print("OIDC subject format: "+("legacy" if claim.get("sub")=="repo:edwardhyl1989-design/theyoungclub-website:ref:refs/heads/main" else "immutable" if claim.get("sub")=="repo:edwardhyl1989-design@359659113/theyoungclub-website@1466948374:ref:refs/heads/main" else "other"))
    print("OIDC allowed event: "+str(claim.get("event_name") in ("push","workflow_dispatch")))
    if smoke:
        req=urllib.request.Request(ENDPOINT,data=b"{}",headers={"Authorization":"Bearer "+token,"Content-Type":"application/json"},method="POST")
        try:
            urllib.request.urlopen(req,timeout=20)
            raise RuntimeError("Empty authenticated request unexpectedly accepted")
        except urllib.error.HTTPError as e:
            if e.code!=400 or json.loads(e.read(4096)).get("error")!="invalid schema":raise RuntimeError("Production auth smoke test failed: HTTP "+str(e.code)) from None
        print("Production authentication verified; anonymous request rejected; no image or post created.")
        return
    m["image_base64"]=base64.b64encode(img).decode("ascii")
    def publish():
        req=urllib.request.Request(ENDPOINT,data=json.dumps(m).encode(),headers={"Authorization":"Bearer "+token,"Content-Type":"application/json"},method="POST")
        try:
            with urllib.request.urlopen(req,timeout=45) as r:return json.load(r)
        except urllib.error.HTTPError as e:
            # Error body deliberately omitted from workflow logs.
            detail=""
            try:
                value=json.loads(e.read(4096)).get("error")
                if value in ("workflow not authorized","publisher account disabled","publisher profile unavailable","invalid GitHub token","production project mismatch","invalid request","invalid post","invalid schema","unsupported image","image upload conflict or failure","image verification failed","post lookup failed","post insert failed; retry same request ID","publisher failure","storage unavailable"):detail=": "+value
            except Exception:pass
            raise RuntimeError("Publisher returned HTTP "+str(e.code)+detail) from None
    first=publish();second=publish()
    if first.get("id")!=m["id"] or second.get("id")!=m["id"] or first.get("sha256")!=hashlib.sha256(img).hexdigest() or second.get("sha256")!=first.get("sha256") or second.get("media")!=first.get("media") or second.get("already") is not True:raise RuntimeError("Image verification or idempotency failed")
    print("Verified upload ID: "+m["id"]+" | media: "+first["media"]+" | image SHA-256: "+hashlib.sha256(img).hexdigest()+" | duplicate retry verified")
if __name__=="__main__":
    main()
