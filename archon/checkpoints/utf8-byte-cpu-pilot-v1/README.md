# Superseded direct UTF-8 byte CPU pilot

This was an initial **small experimental pilot**, trained from random
initialization on the project's 63-passage fixture. It included BOS boundary
symbols in the loss, contrary to the documented direct-byte training contract.
It is superseded by
[`../utf8-byte-cpu-pilot-v2/`](../utf8-byte-cpu-pilot-v2/), which masks BOS
targets. Do not use this checkpoint for inference or model evaluation.

Its files are retained as an audit trail for the loss-mask correction. Public
use was not approved.
