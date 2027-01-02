"""S05-CCR-001 v0.1-draft — synthetic collective causal repair.
UNEXECUTED REVIEW CANDIDATE. Stdlib only; no models, training, network, or G4LO code.
Exact rational arithmetic is the oracle, not a claim of deployed numeric fidelity.
"""
from dataclasses import dataclass
from fractions import Fraction as F
import hashlib
import json
import struct

VERSION = "S05-CCR-001/v0.1-draft"
Q_SCALE = F(1, 16)  # predeclared fixed scale; symmetric signed INT8
MAX_DELTA_SQ = F(16)  # synthetic policy, squared Frobenius units
ALPHAS = (F(0), F(1, 2), F(1))  # fixed finite search

def matrix(rows):
    result = tuple(tuple(F(x) for x in row) for row in rows)
    if not result or any(len(r) != len(result) for r in result):
        raise ValueError("expected nonempty square matrix")
    return result

def identity(n):
    return matrix([[int(i == j) for j in range(n)] for i in range(n)])

def add(a, b):
    if len(a) != len(b):
        raise ValueError("shape mismatch")
    return matrix([[x + y for x, y in zip(r, s)] for r, s in zip(a, b)])

def scale(a, k):
    return matrix([[k*x for x in r] for r in a])

def sub(a, b):
    return add(a, scale(b, -1))

def mul(a, b):
    n = len(a)
    if n != len(b):
        raise ValueError("shape mismatch")
    return matrix([[sum(a[i][k]*b[k][j] for k in range(n))
                    for j in range(n)] for i in range(n)])

def norm_sq(a):
    return sum(x*x for r in a for x in r)

def canonical(x):
    return json.dumps(x, sort_keys=True, separators=(",", ":")).encode("utf-8")

def digest(x):
    return hashlib.sha256(canonical(x)).hexdigest()

def encode(a):
    return [[str(x) for x in r] for r in a]

@dataclass(frozen=True)
class Event:
    parent: str
    source: str
    label: str
    side: str
    transform: tuple

    @property
    def id(self):
        return digest({"parent": self.parent, "source": self.source,
                       "label": self.label, "side": self.side,
                       "transform": encode(self.transform), "version": VERSION})

    def apply(self, w):
        if self.side == "L":
            return mul(self.transform, w)
        if self.side == "R":
            return mul(w, self.transform)
        raise ValueError("unsupported transform")

class Ledger:
    def __init__(self, base):
        self.base = base
        self.root = digest({"schema": VERSION, "base": encode(base)})
        self.events = {}
        self.revoked = set()
        self.ops = 0

    def ancestry(self, head):
        seen = set()
        while head != self.root:
            if head in seen or head not in self.events:
                raise ValueError("missing or cyclic ancestry")
            seen.add(head)
            ev = self.events[head]
            if ev.id != head:
                raise ValueError("event hash mismatch")
            # Source lineage of re-proposed operations is checked separately.
            head = ev.parent
        return seen

    def admissible(self, head, visiting=None):
        if visiting is None:
            visiting = set()
        if head == self.root:
            return
        if head in visiting:
            raise ValueError("source cycle")
        lineage = self.ancestry(head)
        if lineage & self.revoked:
            raise ValueError("revoked lineage")
        for eid in lineage:
            source = self.events[eid].source
            if source:
                self.admissible(source, visiting | {head})

    def append(self, parent, label, side, transform, source=""):
        self.admissible(parent)
        if source:
            self.admissible(source)
            origin = self.events[source]
            if (side, transform) != (origin.side, origin.transform):
                raise ValueError("replay operation does not match source")
        e = Event(parent, source, label, side, transform)
        if e.id in self.events:
            raise ValueError("duplicate event")
        self.events[e.id] = e
        return e.id

    def replay(self, head):
        self.admissible(head)
        path = []
        while head != self.root:
            event = self.events[head]
            path.append(event)
            head = event.parent
        w = self.base
        for event in reversed(path):
            w = event.apply(w)
            self.ops += 1
        return w

def check_peer(ledger, donor_head, declared_head, recipient_head, lease, delta):
    # Authorization is simulated, not cryptographic authentication.
    # A supplied payload must equal the delta derived from the verified donor.
    if declared_head != donor_head or lease != recipient_head:
        raise ValueError("stale donor or recipient lease")
    ledger.admissible(donor_head)
    ledger.admissible(recipient_head)
    if len(delta) != len(ledger.base) or norm_sq(delta) > MAX_DELTA_SQ:
        raise ValueError("shape or norm budget")
    if delta != sub(ledger.replay(donor_head), ledger.base):
        raise ValueError("payload does not match donor lineage")

def storage(w):
    cells = [x for row in w for x in row]
    f32 = [F(struct.unpack("<f", struct.pack("<f", float(x)))[0]) for x in cells]
    # No silent clipping; range failure is a separately reported rejection.
    q = [round(x / Q_SCALE) for x in cells]
    saturated = any(abs(x) > 127 for x in q)
    return {"f32_payload_bytes": 4*len(cells),
            "f32_error_sq": str(sum((x-y)**2 for x,y in zip(cells,f32))),
            "int8_payload_bytes": len(cells),
            "int8_plus_f32_scale_bytes": len(cells)+4,
            "int8_out_of_range": saturated,
            "int8_error_sq": None if saturated else str(sum(
                (x-y*Q_SCALE)**2 for x,y in zip(cells,q)))}

def run_fixture(n):
    if n not in (2, 4):
        raise ValueError("only preregistered shapes")
    base = identity(n)
    def elementary(i,j,v):
        r = [list(row) for row in base]
        r[i][j] = F(v)
        return matrix(r)
    target = elementary(1,0,1)
    specialist = elementary(0,1,2)
    if n == 4:
        # Cross-block coupling: the lower block contributes to column 1.
        r = [list(row) for row in specialist]
        r[2][1] = F(1)
        specialist = matrix(r)
    corrupt = elementary(1,0,-1)
    later = elementary(1,1,2)
    c_extra = elementary(0,1,1)
    ledger = Ledger(base)
    root = ledger.root
    a = ledger.append(root,"A learns target","L",target)
    c1 = ledger.append(root,"C learns target","L",target)
    c = ledger.append(c1,"C specializes","R",c_extra)
    b1 = ledger.append(root,"B learns target","L",target)
    b2 = ledger.append(b1,"B specializes","R",specialist)
    bad = ledger.append(b2,"accidental damage","L",corrupt)
    b = ledger.append(bad,"B later update","R",later)
    damaged = ledger.replay(b)
    da = sub(ledger.replay(a),base)
    dc = sub(ledger.replay(c),base)
    check_peer(ledger,a,a,b,b,da)
    check_peer(ledger,c,c,b,b,dc)

    # Independent closed-form oracle: target [1,1], retained column [4,6].
    rows = [list(row) for row in base]
    rows[0][0], rows[1][0] = F(1), F(1)
    rows[0][1], rows[1][1] = F(4), F(6)
    if n == 4:
        rows[2][1] = F(2)
    reference = matrix(rows)
    def errors(w):
        return (sum((w[i][0]-reference[i][0])**2 for i in range(n)),
                sum((w[i][1]-reference[i][1])**2 for i in range(n)),
                norm_sq(sub(w,reference)))

    # Use synthetic oracle-defined development objectives only, never model holdouts.
    # Strict individual gates, not weighted compensation for damage.
    blend = []
    for alpha in ALPHAS:
        for beta in ALPHAS:
            d = add(scale(da,alpha),scale(dc,beta))
            candidate = add(damaged,d)
            e = errors(candidate)
            blend.append((e,norm_sq(d),alpha,beta,candidate))
    eligible = [x for x in blend if x[0] == (0,0,0) and x[1] <= MAX_DELTA_SQ]
    winner = min(eligible,key=lambda x:(x[1],x[2],x[3])) if eligible else None
    diagnostic = min(blend,key=lambda x:(x[0][2],x[1],x[2],x[3]))

    # Both replay arms create new immutable event IDs and record source ancestry.
    # The corrupt branch remains historical evidence, not deleted.
    before = ledger.ops
    local = ledger.append(b2,"local re-proposal of later","R",later)
    local_w = ledger.replay(local)
    local_ops = ledger.ops-before

    before = ledger.ops
    p1 = ledger.append(root,"peer A target re-proposal","L",target,source=a)
    p2 = ledger.append(p1,"recipient specialization re-proposal","R",specialist,source=b2)
    # Do not source the old later event: its ancestry includes the bad branch.
    p3 = ledger.append(p2,"fresh recipient later operation","R",later)
    peer_w = ledger.replay(p3)
    peer_ops = ledger.ops-before

    before = ledger.ops
    replacement = ledger.replay(a)
    replacement_ops = ledger.ops-before
    clean = mul(mul(target,specialist),later)

    # Simulated revocation is different from accidental damage.
    ledger.revoked.add(c1)
    denied = {}
    for name,dst,declared,lease,payload in (
        ("revoked_ancestor",c,c,b,dc),
        ("stale_donor",a,c,b,da),
        ("stale_recipient",a,a,b1,da),
        ("tampered_payload",a,a,b,scale(da,2)),
        ("excessive_norm",a,a,b,scale(da,100)),
        ("missing_ancestry","0"*64,"0"*64,b,da),
    ):
        try:
            check_peer(ledger,dst,declared,b,lease,payload)
        except ValueError as e:
            denied[name] = str(e)
        else:
            raise AssertionError("unsafe peer accepted: "+name)
    # A repaired descendant must also become ineligible when its source is revoked.
    ledger.revoked.add(a)
    try:
        ledger.admissible(p3)
    except ValueError as e:
        denied["transitive_peer_source_revocation"] = str(e)
    else:
        raise AssertionError("source revocation bypass")

    def result(w, ops, accepted=None):
        e = errors(w)
        return {"target_error_sq":str(e[0]),"retention_error_sq":str(e[1]),
                "total_error_sq":str(e[2]),"reconstruction_exact":not e[2],
                "synthetic_eligible":accepted,"reconstruction_matmuls":ops,
                "storage":storage(w)}
    assert local_w == peer_w == clean == reference
    assert damaged != reference
    assert mul(target,specialist) != mul(specialist,target)
    assert len(denied) == 7
    return {"shape":[n,n],"base_digest":root,
            "damaged":result(damaged,None),
            "blend_search":{"candidates":len(blend),"eligible":len(eligible),
                            "synthetic_eligible":winner is not None,
                            "diagnostic_alpha_beta":[str(diagnostic[2]),str(diagnostic[3])],
                            "diagnostic_only":result(diagnostic[-1],0,winner is not None)},
            "local_rollback_replay":result(local_w,local_ops,True),
            "peer_causal_replay":result(peer_w,peer_ops,True),
            "checkpoint_replacement":result(replacement,replacement_ops,False),
            "clean_recompute":result(clean,2,True),
            "rejections":denied,"ledger_matmuls_including_setup_checks":ledger.ops,
            "execution_authorized":False,
            "energy_joules":None,"peak_rss_bytes":None,
            "network_bytes":None,"latency_seconds":None,
            "subquantum_precision_probe":storage(scale(identity(n),F(1,128))),
            "qualification":"synthetic rational oracle only; no model or hardware gate passed"}

def main():
    report = {"version":VERSION,"fixtures":[run_fixture(2),run_fixture(4)]}
    report["digest"] = digest(report)
    print(json.dumps(report,sort_keys=True,indent=2))

if __name__ == "__main__":
    main()
