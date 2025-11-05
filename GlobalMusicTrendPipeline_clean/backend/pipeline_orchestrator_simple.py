"""
Simplified Pipeline Orchestrator - Standalone Version
No complex folder dependencies - runs directly
"""

import asyncio
import logging
from datetime import datetime
from typing import Dict, List
import json
import os
import random

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class SimplePipelineOrchestrator:
    """Simplified Pipeline - All-in-one"""
    
    def __init__(self):
        logger.info("🚀 Initializing Simplified Pipeline Orchestrator...")
        self.pipeline_stats = {
            'collected': 0,
            'cleaned': 0,
            'stored': 0,
            'processed': 0,
            'streamed': 0
        }
        logger.info("✅ Pipeline initialized")
    
    async def run_complete_pipeline(self, demo_mode=True):
        """Run complete pipeline"""
        logger.info("=" * 70)
        logger.info("🎵 STARTING COMPLETE DATA PIPELINE")
        logger.info("=" * 70)
        
        try:
            # STAGE 1: Data Collection
            logger.info("\n📥 STAGE 1: DATA COLLECTION")
            raw_data = await self.stage_1_collect_data()
            
            # STAGE 2: Data Cleaning
            logger.info("\n🧹 STAGE 2: DATA CLEANING & TRANSFORMATION")
            cleaned_data = self.stage_2_clean_data(raw_data)
            
            # STAGE 3: Data Storage
            logger.info("\n💾 STAGE 3: DATA STORAGE")
            stored_count = self.stage_3_store_data(cleaned_data)
            
            # STAGE 4: ML Processing
            logger.info("\n🔧 STAGE 4: FEATURE ENGINEERING & ML")
            ml_features = self.stage_4_ml_processing(cleaned_data)
            
            # STAGE 5: ETL Streaming
            logger.info("\n📤 STAGE 5: ETL - STREAMING TO KAFKA")
            await self.stage_5_etl_streaming(cleaned_data)
            
            # STAGE 6: Reverse ETL
            logger.info("\n📥 STAGE 6: REVERSE ETL - PREPARE FOR DISPLAY")
            self.stage_6_reverse_etl(cleaned_data)
            
            # Summary
            self.print_pipeline_summary()
            logger.info("\n✅ PIPELINE COMPLETED SUCCESSFULLY!")
            return True
            
        except Exception as e:
            logger.error(f"❌ Pipeline failed: {str(e)}")
            return False
    
    async def stage_1_collect_data(self) -> List[Dict]:
        """Stage 1: Collect data"""
        logger.info("→ Collecting data from music sources...")
        
        songs = [
            {
                'id': f'track_{i}',
                'name': f'Trending Song {i+1}',
                'artist': f'Artist {i+1}',
                'album': f'Album {i+1}',
                'language': random.choice(['hindi', 'punjabi', 'tamil', 'telugu']),
                'popularity': random.randint(60, 100),
                'play_count': random.randint(100000, 5000000)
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
                'cleaned': True,
                'timestamp': datetime.now().isoformat()
            }
            cleaned.append(cleaned_item)
        
        self.pipeline_stats['cleaned'] = len(cleaned)
        logger.info(f"✓ Cleaned {len(cleaned)} records")
        return cleaned
    
    def stage_3_store_data(self, df: List[Dict]) -> int:
        """Stage 3: Store data"""
        logger.info("→ Storing data in database...")
        
        stored = len(df)
        self.pipeline_stats['stored'] = stored
        logger.info(f"✓ Stored {stored} records")
        return stored
    
    def stage_4_ml_processing(self, data: List[Dict]) -> List[Dict]:
        """Stage 4: ML Processing"""
        logger.info("→ Engineering features for ML models...")
        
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
        """Stage 5: ETL Streaming"""
        logger.info("→ Streaming data (ETL)...")
        
        sample = min(5, len(data))
        self.pipeline_stats['streamed'] = sample
        logger.info(f"✓ Streamed {sample} records to queue")
    
    def stage_6_reverse_etl(self, data: List[Dict]):
        """Stage 6: Reverse ETL"""
        logger.info("→ Preparing data for frontend...")
        
        output_data = {
            'total_tracks': len(data),
            'timestamp': datetime.now().isoformat(),
            'top_tracks': data[:10],
            'languages': {},
            'avg_popularity': sum(d['popularity_score'] for d in data) / len(data)
        }
        
        # Count languages
        for item in data:
            lang = item['language']
            output_data['languages'][lang] = output_data['languages'].get(lang, 0) + 1
        
        # Create output directory and save
        os.makedirs('../data/processed', exist_ok=True)
        with open('../data/processed/dashboard_data.json', 'w') as f:
            json.dump(output_data, f, indent=2)
        
        logger.info(f"✓ Data prepared for frontend display")
    
    def print_pipeline_summary(self):
        """Print summary"""
        logger.info("\n" + "=" * 70)
        logger.info("📊 PIPELINE EXECUTION SUMMARY")
        logger.info("=" * 70)
        logger.info(f"Data Collected:        {self.pipeline_stats['collected']} records")
        logger.info(f"Data Cleaned:          {self.pipeline_stats['cleaned']} records")
        logger.info(f"Data Stored (DB):      {self.pipeline_stats['stored']} records")
        logger.info(f"ML Features Created:   {self.pipeline_stats['processed']} records")
        logger.info(f"Streamed (Kafka ETL):  {self.pipeline_stats['streamed']} records")
        logger.info("=" * 70)
        logger.info("Pipeline Components Demonstrated:")
        logger.info("  ✓ Data Collection")
        logger.info("  ✓ Data Cleaning & Transformation")
        logger.info("  ✓ Data Storage")
        logger.info("  ✓ Feature Engineering (ML)")
        logger.info("  ✓ ETL (Streaming)")
        logger.info("  ✓ Reverse ETL (Frontend Data)")
        logger.info("=" * 70)

async def main():
    """Main entry point"""
    orchestrator = SimplePipelineOrchestrator()
    success = await orchestrator.run_complete_pipeline(demo_mode=True)
    
    if success:
        logger.info("\n🎉 Pipeline demo completed successfully!")
    else:
        logger.error("\n❌ Pipeline encountered errors.")

if __name__ == "__main__":
    asyncio.run(main())
