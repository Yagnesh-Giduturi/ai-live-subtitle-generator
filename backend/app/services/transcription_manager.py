import asyncio
from concurrent.futures import ThreadPoolExecutor
from threading import BoundedSemaphore
from typing import Any, Callable


class ProcessingBusyError(RuntimeError):
    pass


class TranscriptionManager:
    """Runs model work off-loop and caps running plus waiting inference jobs."""

    def __init__(self, executor: ThreadPoolExecutor, max_pending: int = 3):
        self.executor = executor
        self.slots = BoundedSemaphore(max(1, max_pending))

    async def run(self, function: Callable[..., Any], *args: Any) -> Any:
        if not self.slots.acquire(blocking=False):
            raise ProcessingBusyError("Transcription queue is full")
        release_on_completion = False
        try:
            concurrent_future = self.executor.submit(function, *args)
            future = asyncio.wrap_future(concurrent_future)
            try:
                return await future
            except asyncio.CancelledError:
                # Keep the capacity slot until native inference actually ends,
                # even if cancelling the asyncio wrapper cannot stop that work.
                concurrent_future.add_done_callback(lambda _: self.slots.release())
                release_on_completion = True
                raise
        finally:
            if not release_on_completion:
                self.slots.release()
