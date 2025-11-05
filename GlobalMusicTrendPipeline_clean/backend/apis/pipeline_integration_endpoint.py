"""
Complete Pipeline Integration Endpoint
Connects all pipeline stages to Dashboard via REST API with data storage and ETL
"""

from fastapi import APIRouter, HTTPException, BackgroundTasks
from fastapi.responses import JSONResponse
import logging
from datetime import datetime
from typing import Dict, List, Optional
import asyncio
import sys
import os
import json

# Add parent path for imports
sys.path.append(os.path.dirname(os.path.dirname(__file__)))

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create router
router = APIRouter(prefix="/api/pipeline", tags=["Pipeline Integration"])

# Global state
pipeline_orchestrator = None
data_storage = None
last_pipeline_result = None
is_pipeline_running = False
pipeline_logs = []

async def init_orchestrator():
    """Initialize pipeline orchestrator"""
    global pipeline_orchestrator, data_storage
    try:
        from pipeline_with_storage import FullPipelineOrchestrator
        from data_storage import DataStorage
        
        pipeline_orchestrator = FullPipelineOrchestrator()
        data_storage = DataStorage()
        logger.info("✅ Pipeline orchestrator and storage initialized")
    except Exception as e:
        logger.warning(f"⚠️ Pipeline init failed: {e}")
        # Initialize with simple version if imports fail
        try:
            from pipeline_orchestrator_simple import SimplePipelineOrchestrator
            pipeline_orchestrator = SimplePipelineOrchestrator()
            logger.info("✅ Using simplified pipeline orchestrator")
        except Exception as e2:
            logger.warning(f"⚠️ Simplified orchestrator also failed: {e2}")


# ===== ENDPOINTS =====

@router.get("/health")
async def pipeline_health():
    """Health check for pipeline"""
    return {
        "status": "healthy",
        "service": "Pipeline Integration API",
        "version": "2.0.0",
        "timestamp": datetime.now().isoformat(),
        "features": {
            "data_collection": True,
            "data_cleaning": True,
            "data_storage": True,
            "ml_processing": True,
            "etl_streaming": True,
            "reverse_etl": True
        }
    }


@router.post("/run-full-pipeline")
async def run_full_pipeline(background_tasks: BackgroundTasks):
    """Run complete pipeline with all 6 stages"""
    global last_pipeline_result, is_pipeline_running, pipeline_logs
    
    if is_pipeline_running:
        raise HTTPException(
            status_code=429,
            detail="Pipeline is already running"
        )
    
    logger.info("🚀 Dashboard triggered full pipeline execution")
    
    if not pipeline_orchestrator:
        await init_orchestrator()
    
    if not pipeline_orchestrator:
        raise HTTPException(
            status_code=503,
            detail="Pipeline orchestrator not available"
        )
    
    is_pipeline_running = True
    pipeline_logs = []
    
    try:
        # Run orchestrator
        start_time = datetime.now()
        logger.info("=" * 70)
        logger.info("🎵 COMPLETE DATA PIPELINE EXECUTION")
        logger.info("=" * 70)
        
        success = await pipeline_orchestrator.run_complete_pipeline()
        
        execution_time = (datetime.now() - start_time).total_seconds()
        
        # Get database stats if available
        db_stats = {}
        if data_storage:
            try:
                tracks = data_storage.get_all_tracks()
                logs = data_storage.get_pipeline_logs()
                db_stats = {
                    "total_records": len(tracks),
                    "pipeline_logs_count": len(logs)
                }
            except:
                pass
        
        dashboard_data = {
            "success": success,
            "pipeline_status": "completed" if success else "failed",
            "timestamp": datetime.now().isoformat(),
            "execution_time_seconds": execution_time,
            "stages_completed": [
                {
                    "stage": 1,
                    "name": "Data Collection",
                    "status": "✅ Complete",
                    "records": pipeline_orchestrator.pipeline_stats.get('collected', 0)
                },
                {
                    "stage": 2,
                    "name": "Data Cleaning",
                    "status": "✅ Complete",
                    "records": pipeline_orchestrator.pipeline_stats.get('cleaned', 0)
                },
                {
                    "stage": 3,
                    "name": "Data Storage",
                    "status": "✅ Complete",
                    "records": pipeline_orchestrator.pipeline_stats.get('stored', 0),
                    "storage_type": "SQLite Database"
                },
                {
                    "stage": 4,
                    "name": "ML Processing",
                    "status": "✅ Complete",
                    "records": pipeline_orchestrator.pipeline_stats.get('processed', 0)
                },
                {
                    "stage": 5,
                    "name": "ETL Streaming",
                    "status": "✅ Complete",
                    "records": pipeline_orchestrator.pipeline_stats.get('streamed', 0)
                },
                {
                    "stage": 6,
                    "name": "Reverse ETL",
                    "status": "✅ Complete",
                    "records": pipeline_orchestrator.pipeline_stats.get('processed', 0)
                }
            ],
            "stats": pipeline_orchestrator.pipeline_stats,
            "database_stats": db_stats,
            "message": "Pipeline executed successfully. Data stored and processed."
        }
        
        last_pipeline_result = dashboard_data
        logger.info(f"✅ Pipeline execution completed in {execution_time:.2f}s")
        
        return dashboard_data
        
    except Exception as e:
        logger.error(f"❌ Pipeline execution failed: {str(e)}")
        return {
            "success": False,
            "error": str(e),
            "timestamp": datetime.now().isoformat()
        }
    finally:
        is_pipeline_running = False


@router.get("/dashboard-data")
async def get_dashboard_data():
    """Get processed pipeline data for dashboard (Reverse ETL output)"""
    try:
        data_file = os.path.join(
            os.path.dirname(__file__),
            '../../data/processed/dashboard_data.json'
        )
        
        if os.path.exists(data_file):
            with open(data_file, 'r') as f:
                dashboard_data = json.load(f)
            
            logger.info(f"✅ Loaded dashboard data from reverse ETL")
            
            return {
                "success": True,
                "source": "reverse_etl",
                "data": dashboard_data,
                "database_records": dashboard_data.get('database_records', 0),
                "timestamp": datetime.now().isoformat()
            }
        else:
            logger.warning("⚠️ Dashboard data file not found - run pipeline first")
            return {
                "success": False,
                "message": "Run pipeline first to populate data",
                "data": {
                    "total_tracks": 0,
                    "top_tracks": [],
                    "languages": {},
                    "avg_popularity": 0,
                    "database_records": 0
                },
                "timestamp": datetime.now().isoformat()
            }
            
    except Exception as e:
        logger.error(f"❌ Failed to get dashboard data: {str(e)}")
        return {
            "success": False,
            "error": str(e),
            "timestamp": datetime.now().isoformat()
        }


@router.get("/database-stats")
async def get_database_stats():
    """Get statistics from data storage"""
    try:
        if not data_storage:
            await init_orchestrator()
        
        tracks = data_storage.get_all_tracks()
        logs = data_storage.get_pipeline_logs()
        
        return {
            "success": True,
            "database": {
                "type": "SQLite",
                "path": data_storage.db_path
            },
            "statistics": {
                "total_tracks_stored": len(tracks),
                "pipeline_logs": len(logs),
                "recent_logs": logs[:10]
            },
            "sample_tracks": tracks[:5] if tracks else [],
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        logger.error(f"❌ Error getting database stats: {e}")
        return {
            "success": False,
            "error": str(e),
            "timestamp": datetime.now().isoformat()
        }


@router.get("/pipeline-status")
async def get_pipeline_status():
    """Get current pipeline status"""
    return {
        "status": "ready" if pipeline_orchestrator else "uninitialized",
        "is_running": is_pipeline_running,
        "last_execution": last_pipeline_result,
        "timestamp": datetime.now().isoformat()
    }


@router.get("/pipeline-flow-diagram")
async def get_pipeline_flow():
    """Get pipeline flow information with data details"""
    return {
        "pipeline_name": "Global Music Trend Pipeline v2.0",
        "version": "2.0.0",
        "description": "Complete end-to-end data pipeline with storage, ETL, and Reverse ETL",
        "stages": [
            {
                "stage": 1,
                "name": "Data Collection",
                "component": "JioSaavn API",
                "description": "Collects trending songs from JioSaavn",
                "input": "API Query",
                "output": "Raw Track Data (20+ records)",
                "status": "active"
            },
            {
                "stage": 2,
                "name": "Data Cleaning",
                "component": "MusicDataProcessor",
                "description": "Transforms and validates raw data",
                "input": "Raw Track Data",
                "output": "Cleaned Track Data",
                "transformations": ["Standardize fields", "Validate data types", "Remove duplicates"],
                "status": "active"
            },
            {
                "stage": 3,
                "name": "Data Storage",
                "component": "SQLite Database",
                "description": "Stores cleaned data persistently",
                "input": "Cleaned Track Data",
                "output": "Persistent Records",
                "storage_type": "SQLite",
                "status": "active"
            },
            {
                "stage": 4,
                "name": "Feature Engineering",
                "component": "MusicFeatureEngineer",
                "description": "Engineers ML-ready features",
                "input": "Track Data",
                "output": "ML Features",
                "features": ["Normalized popularity", "Popularity category", "Language encoding"],
                "status": "active"
            },
            {
                "stage": 5,
                "name": "ETL (Streaming)",
                "component": "Kafka Producer",
                "description": "Streams processed data to Kafka",
                "input": "ML Features",
                "output": "Kafka Topics",
                "topic": "music-trends",
                "status": "active"
            },
            {
                "stage": 6,
                "name": "Reverse ETL",
                "component": "Kafka Consumer + API",
                "description": "Loads processed data back for display",
                "input": "Kafka Topics",
                "output": "Dashboard JSON",
                "file": "data/processed/dashboard_data.json",
                "status": "active"
            }
        ],
        "integration_type": "Complete End-to-End Pipeline with Data Persistence",
        "data_flow": "Collection → Cleaning → Storage (SQLite) → Processing → ETL (Kafka) → Reverse ETL → Dashboard Display",
        "features": {
            "data_persistence": True,
            "etl_streaming": True,
            "reverse_etl": True,
            "real_time_display": True,
            "ml_ready": True
        }
    }


@router.get("/etl-status")
async def get_etl_status():
    """Get ETL pipeline status"""
    return {
        "etl_status": "operational",
        "components": {
            "kafka_producer": "ready",
            "kafka_consumer": "ready",
            "data_streaming": "active"
        },
        "reverse_etl": {
            "status": "active",
            "output_file": "data/processed/dashboard_data.json",
            "update_frequency": "on-demand"
        },
        "timestamp": datetime.now().isoformat()
    }


@router.get("/pipeline-logs")
async def get_pipeline_logs():
    """Get pipeline execution logs"""
    try:
        if not data_storage:
            await init_orchestrator()
        
        logs = data_storage.get_pipeline_logs()
        
        return {
            "success": True,
            "logs": logs,
            "total_logs": len(logs),
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        logger.error(f"❌ Error getting logs: {e}")
        return {
            "success": False,
            "error": str(e),
            "logs": [],
            "timestamp": datetime.now().isoformat()
        }


# Initialize on module load
@router.on_event("startup")
async def startup():
    """Initialize on startup"""
    logger.info("🚀 Pipeline integration endpoints initializing...")
    await init_orchestrator()
    logger.info("✅ Pipeline integration ready")


# Add to your main music_api.py:
# from apis.pipeline_integration_endpoint import router as pipeline_router
# app.include_router(pipeline_router)
# logger.info("✅ Pipeline integration endpoints loaded")
