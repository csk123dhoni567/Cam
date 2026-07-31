from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field


class CounterStatsResponse(BaseModel):
    inCount: int = 0
    outCount: int = 0
    occupancy: int = 0
    updatedAt: Optional[str] = None


class UpdateStatsRequest(BaseModel):
    inCount: int = Field(..., ge=0)
    outCount: int = Field(..., ge=0)
    occupancy: int = Field(..., ge=0)


class CrossingLogCreate(BaseModel):
    personId: int
    direction: str  # 'IN' or 'OUT'
    confidence: Optional[float] = 0.92
    cameraName: Optional[str] = "Doorway Cam"
    occupancyAfter: int
    date: Optional[str] = None
    time: Optional[str] = None


class CrossingLogResponse(BaseModel):
    id: str
    timestamp: str
    personId: int
    direction: str
    confidence: float
    cameraName: str
    occupancyAfter: int
    date: Optional[str] = None
    time: Optional[str] = None

    class Config:
        from_attributes = True


class CameraCreate(BaseModel):
    name: str
    type: str  # 'webcam', 'rtsp', 'sample', 'video_upload'
    url: Optional[str] = ""
    deviceId: Optional[str] = ""


class CameraResponse(BaseModel):
    id: str
    name: str
    type: str
    url: Optional[str] = ""
    deviceId: Optional[str] = ""
    status: str
    createdAt: Optional[str] = None

    class Config:
        from_attributes = True


class HourlyAnalyticsResponse(BaseModel):
    hour: str
    inCount: int
    outCount: int
    peakOccupancy: int


class LineConfig(BaseModel):
    orientation: str = "horizontal"  # 'horizontal' or 'vertical'
    position: float = 0.5  # 0.0 to 1.0 (fraction of width or height)
    hysteresis: int = 20  # pixels offset threshold


class LoginRequest(BaseModel):
    username: str
    password: str


class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str


class UserResponse(BaseModel):
    id: str
    username: str
    email: str
    role: str

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

