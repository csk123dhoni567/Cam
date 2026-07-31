import os
from datetime import datetime
from sqlalchemy import create_engine, Column, String, Integer, Float, DateTime, Text
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./counter_app_data.db")

engine = create_engine(
    DATABASE_URL, connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class CameraModel(Base):
    __tablename__ = "cameras"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    type = Column(String, nullable=False)  # 'sample', 'webcam', 'rtsp', 'video_upload'
    url = Column(Text, default="")
    deviceId = Column(String, default="")
    status = Column(String, default="active")
    createdAt = Column(DateTime, default=datetime.utcnow)


class CrossingLogModel(Base):
    __tablename__ = "crossing_logs"

    id = Column(String, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    personId = Column(Integer, nullable=False)
    direction = Column(String, nullable=False)  # 'IN' or 'OUT'
    confidence = Column(Float, default=0.92)
    cameraName = Column(String, default="Doorway Cam")
    occupancyAfter = Column(Integer, default=0)
    date = Column(String, default=lambda: datetime.utcnow().strftime("%Y-%m-%d"))
    time = Column(String, default=lambda: datetime.utcnow().strftime("%H:%M:%S"))


class CounterSummaryModel(Base):
    __tablename__ = "counter_summary"

    id = Column(Integer, primary_key=True, default=1)
    inCount = Column(Integer, default=0)
    outCount = Column(Integer, default=0)
    occupancy = Column(Integer, default=0)
    updatedAt = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class UserModel(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    username = Column(String, unique=True, nullable=False, index=True)
    email = Column(String, unique=True, nullable=False, index=True)
    hashedPassword = Column(String, nullable=False)
    role = Column(String, default="admin")
    createdAt = Column(DateTime, default=datetime.utcnow)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # Initialize default summary row if absent
        summary = db.query(CounterSummaryModel).filter(CounterSummaryModel.id == 1).first()
        if not summary:
            summary = CounterSummaryModel(id=1, inCount=0, outCount=0, occupancy=0)
            db.add(summary)

        # Seed default sample cameras if table empty
        cam_count = db.query(CameraModel).count()
        if cam_count == 0:
            default_cams = [
                CameraModel(
                    id="cam-1",
                    name="Entrance Doorway - CCTV 01",
                    type="sample",
                    url="sample_doorway_1",
                    status="active",
                ),
                CameraModel(
                    id="cam-2",
                    name="Main Lobby West - CCTV 02",
                    type="sample",
                    url="sample_lobby_2",
                    status="active",
                ),
                CameraModel(
                    id="cam-3",
                    name="Webcam Primary",
                    type="webcam",
                    url="",
                    status="inactive",
                ),
            ]
            db.add_all(default_cams)

        # Seed default admin user if table empty
        user_count = db.query(UserModel).count()
        if user_count == 0:
            from auth import hash_password
            admin_user = UserModel(
                id="usr-admin-01",
                username="admin",
                email="admin@example.com",
                hashedPassword=hash_password("Admin@123"),
                role="administrator"
            )
            db.add(admin_user)

        db.commit()
    except Exception as e:
        db.rollback()
        print(f"Database initialization warning: {e}")
    finally:
        db.close()
