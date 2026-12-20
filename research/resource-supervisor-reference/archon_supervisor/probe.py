"""Environment & Linux cgroup memory-enforcement capability probe.

Fail-closed rule: periodic RSS sampling is NOT treated as a guaranteed hard cap.
"""

from __future__ import annotations

import os
import platform
import resource
import sys
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class EnforcementCapabilities:
    """Observed runtime enforcement capabilities for the current host/container."""

    platform: str
    python_version: str
    cgroup_version: str | None
    current_cgroup_path: str | None
    memory_controller_available: bool
    cgroup_writable_for_child: bool
    cgroup_probe_detail: str
    rlimit_as_supported: bool
    torch_installed: bool
    torch_version: str | None
    torch_single_thread_capable: bool
    hard_memory_mode: str  # "cgroup_v2", "rlimit_as_only", or "unsupported"

    @property
    def supports_isolated_cgroup_memory(self) -> bool:
        return (
            self.cgroup_version == "v2"
            and self.memory_controller_available
            and self.cgroup_writable_for_child
        )

    @property
    def supports_hard_memory_limit(self) -> bool:
        return self.hard_memory_mode in {"cgroup_v2", "rlimit_as_only"}

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        data["supports_isolated_cgroup_memory"] = self.supports_isolated_cgroup_memory
        data["supports_hard_memory_limit"] = self.supports_hard_memory_limit
        return data


def _read_text(path: Path) -> str | None:
    try:
        return path.read_text(encoding="utf-8").strip()
    except OSError:
        return None


def probe_environment() -> EnforcementCapabilities:
    """Inspect Linux cgroup v2/v1, writable delegation, RLIMIT_AS, and PyTorch."""
    cgroup_root = Path("/sys/fs/cgroup")
    cgroup_version: str | None = None
    current_cg: str | None = None
    mem_controller = False
    cg_writable = False
    detail = "cgroup filesystem not found"

    if cgroup_root.exists():
        controllers_file = cgroup_root / "cgroup.controllers"
        if controllers_file.exists():
            cgroup_version = "v2"
            controllers = _read_text(controllers_file) or ""
            mem_controller = "memory" in controllers.split()
            proc_cg = _read_text(Path("/proc/self/cgroup")) or ""
            for line in proc_cg.splitlines():
                if line.startswith("0::"):
                    current_cg = line[3:].strip()
                    break
            if current_cg:
                cg_dir = cgroup_root / current_cg.lstrip("/")
                if cg_dir.exists() and os.access(cg_dir, os.W_OK):
                    subtree = _read_text(cg_dir / "cgroup.subtree_control") or ""
                    if "memory" in subtree.split():
                        cg_writable = True
                        detail = f"cgroup v2 memory controller delegated at {cg_dir}"
                    else:
                        detail = (
                            f"cgroup v2 dir {cg_dir} writable, but 'memory' not in "
                            f"cgroup.subtree_control ({subtree!r})"
                        )
                else:
                    detail = f"cgroup v2 dir {cg_dir} not writable by uid={os.getuid()}"
            else:
                detail = "cgroup v2 present but /proc/self/cgroup has no unified path"
        elif (cgroup_root / "memory" / "memory.limit_in_bytes").exists():
            cgroup_version = "v1"
            mem_controller = True
            mem_dir = cgroup_root / "memory"
            cg_writable = os.access(mem_dir, os.W_OK)
            detail = (
                "cgroup v1 memory controller present; writable="
                f"{cg_writable}"
            )
        else:
            detail = "cgroup filesystem exists without v2 controllers or v1 memory"

    rlimit_as_ok = False
    try:
        soft, hard = resource.getrlimit(resource.RLIMIT_AS)
        rlimit_as_ok = soft is not None and hard is not None
    except (OSError, ValueError):
        rlimit_as_ok = False

    torch_installed = False
    torch_version: str | None = None
    torch_single_thread = False
    try:
        import torch  # type: ignore

        torch_installed = True
        torch_version = getattr(torch, "__version__", "unknown")
        torch_single_thread = callable(getattr(torch, "set_num_threads", None))
    except ImportError:
        pass

    if cgroup_version == "v2" and mem_controller and cg_writable:
        hard_mode = "cgroup_v2"
    elif rlimit_as_ok:
        hard_mode = "rlimit_as_only"
    else:
        hard_mode = "unsupported"

    return EnforcementCapabilities(
        platform=f"{platform.system()} {platform.release()} ({platform.machine()})",
        python_version=sys.version.split()[0],
        cgroup_version=cgroup_version,
        current_cgroup_path=current_cg,
        memory_controller_available=mem_controller,
        cgroup_writable_for_child=cg_writable,
        cgroup_probe_detail=detail,
        rlimit_as_supported=rlimit_as_ok,
        torch_installed=torch_installed,
        torch_version=torch_version,
        torch_single_thread_capable=torch_single_thread,
        hard_memory_mode=hard_mode,
    )


if __name__ == "__main__":
    import json

    print(json.dumps(probe_environment().to_dict(), indent=2))
