from pydantic import BaseModel, Field


class AudioPacket(BaseModel):
    sample_rate: int = Field(gt=0, le=96000)
    sequence: int = Field(ge=0)
    start_time: float = Field(ge=0)


class SubtitleSegment(BaseModel):
    id: str
    start: float
    end: float
    text: str
    language: str | None = None
    is_final: bool = True
    confidence: float | None = None

