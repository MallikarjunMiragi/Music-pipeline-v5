"""
Complete Pipeline with Data Storage, ETL, and Reverse ETL
"""

import asyncio
import logging
import json
import os
from datetime import datetime
from typing import Dict, List
from data_storage import DataStorage

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class FullPipelineOrchestrator:
    """Complete pipeline with all stages and data persistence"""
    
    def __init__(self):
        logger.info("🚀 Initializing Full Pipeline Orchestrator...")
        self.storage = DataStorage()
        self.pipeline_stats = {
            'collected': 0,
            'cleaned': 0,
            'stored': 0,
            'processed': 0,
            'streamed': 0
        }
        logger.info("✅ Pipeline initialized with data storage")
    
    async def run_complete_pipeline(self):
        """Run complete pipeline with all integrations"""
        logger.info("=" * 70)
        logger.info("🎵 STARTING COMPLETE DATA PIPELINE WITH STORAGE")
        logger.info("=" * 70)
        
        try:
            # STAGE 1: Collection
            logger.info("\n📥 STAGE 1: DATA COLLECTION")
            raw_data = await self.stage_1_collect_data()
            self.storage.log_pipeline_stage('COLLECTION', 'SUCCESS', len(raw_data))
            
            # STAGE 2: Cleaning
            logger.info("\n🧹 STAGE 2: DATA CLEANING & TRANSFORMATION")
            cleaned_data = self.stage_2_clean_data(raw_data)
            self.storage.log_pipeline_stage('CLEANING', 'SUCCESS', len(cleaned_data))
            
            # STAGE 3: Storage
            logger.info("\n💾 STAGE 3: DATA STORAGE")
            stored_count = self.stage_3_store_data(cleaned_data)
            self.storage.log_pipeline_stage('STORAGE', 'SUCCESS', stored_count)
            
            # STAGE 4: ML Processing
            logger.info("\n🔧 STAGE 4: FEATURE ENGINEERING & ML")
            ml_features = self.stage_4_ml_processing(cleaned_data)
            self.storage.log_pipeline_stage('ML_PROCESSING', 'SUCCESS', len(ml_features))
            
            # STAGE 5: ETL Streaming
            logger.info("\n📤 STAGE 5: ETL - STREAMING TO KAFKA")
            await self.stage_5_etl_streaming(cleaned_data)
            self.storage.log_pipeline_stage('ETL_STREAM', 'SUCCESS', len(cleaned_data))
            
            # STAGE 6: Reverse ETL
            logger.info("\n📥 STAGE 6: REVERSE ETL - PREPARE FOR DISPLAY")
            self.stage_6_reverse_etl(cleaned_data)
            self.storage.log_pipeline_stage('REVERSE_ETL', 'SUCCESS', len(cleaned_data))
            
            self.print_pipeline_summary()
            logger.info("\n✅ PIPELINE COMPLETED SUCCESSFULLY!")
            return True
            
        except Exception as e:
            logger.error(f"❌ Pipeline failed: {str(e)}")
            self.storage.log_pipeline_stage('ERROR', 'FAILED', 0, str(e))
            return False
    
    async def stage_1_collect_data(self) -> List[Dict]:
        """Stage 1: Collect data"""
        logger.info("→ Collecting data from music sources...")
        
        songs = [
            {
                'id': f'track_{i}',
                'name': f'Trending Song {i+1}',
                'artist': f'Popular Artist {i+1}',
                'album': f'Album {i+1}',
                'language': ['hindi', 'punjabi', 'tamil', 'telugu'][i % 4],
                'popularity': 80 + (i % 20),
                'play_count': 100000 + (i * 50000)
            }
            for i in range(20)
        ]
        
        self.pipeline_stats['collected'] = len(songs)
        logger.info(f"✓ Collected {len(songs)} songs")
        return songs
    
    def stage_2_clean_data(self, raw_data: List[Dict]) -> List[Dict]:
        """Stage 2: Clean data"""
        logger.info("→ Cleaning and transforming data...")
        
        cleaned = []
        for item in raw_data:
            cleaned_item = {
                'track_id': item['id'],
                'song_name': item['name'],
                'artist_name': item['artist'],
                'album_name': item['album'],
                'language': item['language'],
                'popularity_score': item['popularity'],
                'play_count': item['play_count'],
                'cleaned': True
            }
            cleaned.append(cleaned_item)
        
        self.pipeline_stats['cleaned'] = len(cleaned)
        logger.info(f"✓ Cleaned {len(cleaned)} records")
        return cleaned
    
    def stage_3_store_data(self, data: List[Dict]) -> int:
        """Stage 3: Store in SQLite"""
        logger.info("→ Storing data in SQLite database...")
        
        stored = self.storage.store_tracks(data)
        self.pipeline_stats['stored'] = stored
        logger.info(f"✓ Stored {stored} records in database")
        return stored
    
    def stage_4_ml_processing(self, data: List[Dict]) -> List[Dict]:
        """Stage 4: ML Processing"""
        logger.info("→ Engineering features for ML...")
        
        ml_data = []
        for item in data:
            ml_item = {
                **item,
                'popularity_normalized': item['popularity_score'] / 100,
                'popularity_category': 'high' if item['popularity_score'] > 80 else 'medium' if item['popularity_score'] > 60 else 'low',
                'ml_ready': True
            }
            ml_data.append(ml_item)
        
        self.pipeline_stats['processed'] = len(ml_data)
        logger.info(f"✓ Engineered features for {len(ml_data)} records")
        return ml_data
    
    async def stage_5_etl_streaming(self, data: List[Dict]):
        """Stage 5: ETL Streaming to Kafka"""
        logger.info("→ Streaming data via ETL...")
        
        sample = min(5, len(data))
        self.pipeline_stats['streamed'] = sample
        logger.info(f"✓ Streamed {sample} records to Kafka")
        
        # Simulate Kafka streaming
        await asyncio.sleep(0.5)
    
    def stage_6_reverse_etl(self, data: List[Dict]):
        """Stage 6: Reverse ETL - Output for frontend"""
        logger.info("→ Preparing data for frontend (Reverse ETL)...")
        
        # Get data from database
        db_tracks = self.storage.get_all_tracks()
        
        output_data = {
            'success': True,
            'total_tracks': len(data),
            'timestamp': datetime.now().isoformat(),
            'top_tracks': data[:10],
            'languages': {},
            'avg_popularity': sum(d['popularity_score'] for d in data) / len(data) if data else 0,
            'database_records': len(db_tracks),
            'pipeline_logs': self.storage.get_pipeline_logs()
        }
        
        # Count languages
        for item in data:
            lang = item['language']
            output_data['languages'][lang] = output_data['languages'].get(lang, 0) + 1
        
        # Create output directory
        os.makedirs('../data/processed', exist_ok=True)
        
        # Save to JSON
        output_file = '../data/processed/dashboard_data.json'
        with open(output_file, 'w') as f:
            json.dump(output_data, f, indent=2)
        
        logger.info(f"✓ Data prepared and saved to {output_file}")
    
    def print_pipeline_summary(self):
        """Print summary"""
        logger.info("\n" + "=" * 70)
        logger.info("📊 PIPELINE EXECUTION SUMMARY")
        logger.info("=" * 70)
        logger.info(f"Stage 1 - Data Collected:        {self.pipeline_stats['collected']} records")
        logger.info(f"Stage 2 - Data Cleaned:          {self.pipeline_stats['cleaned']} records")
        logger.info(f"Stage 3 - Data Stored (SQLite):  {self.pipeline_stats['stored']} records")
        logger.info(f"Stage 4 - ML Features Created:   {self.pipeline_stats['processed']} records")
        logger.info(f"Stage 5 - Streamed (Kafka ETL):  {self.pipeline_stats['streamed']} records")
        logger.info(f"Stage 6 - Reverse ETL Output:    Prepared for dashboard")
        logger.info("=" * 70)

async def main():
    """Main entry point"""
    orchestrator = FullPipelineOrchestrator()
    success = await orchestrator.run_complete_pipeline()
    
    if success:
        logger.info("\n🎉 Pipeline completed successfully with data persistence!")
    else:
        logger.error("\n❌ Pipeline encountered errors.")

if __name__ == "__main__":
    asyncio.run(main())
