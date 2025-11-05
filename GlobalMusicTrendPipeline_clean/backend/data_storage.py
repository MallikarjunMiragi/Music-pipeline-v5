"""
Data Storage Layer - SQLite Integration
Stores processed music data
"""

import sqlite3
import json
import os
from datetime import datetime
from typing import List, Dict

class DataStorage:
    """SQLite-based data storage"""
    
    def __init__(self, db_path='../data/music_pipeline.db'):
        os.makedirs(os.path.dirname(db_path) or '.', exist_ok=True)
        self.db_path = db_path
        self.init_database()
    
    def init_database(self):
        """Create tables if they don't exist"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        # Tracks table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS tracks (
                id TEXT PRIMARY KEY,
                song_name TEXT,
                artist_name TEXT,
                album_name TEXT,
                language TEXT,
                popularity_score REAL,
                play_count INTEGER,
                ml_features TEXT,
                created_at TIMESTAMP,
                updated_at TIMESTAMP
            )
        ''')
        
        # Pipeline logs table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS pipeline_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                stage TEXT,
                status TEXT,
                records_count INTEGER,
                timestamp TIMESTAMP,
                details TEXT
            )
        ''')
        
        # Analytics table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS analytics (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                metric_name TEXT,
                metric_value TEXT,
                timestamp TIMESTAMP
            )
        ''')
        
        conn.commit()
        conn.close()
    
    def store_tracks(self, tracks: List[Dict]) -> int:
        """Store tracks in database"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        stored_count = 0
        for track in tracks:
            try:
                cursor.execute('''
                    INSERT OR REPLACE INTO tracks 
                    (id, song_name, artist_name, album_name, language, popularity_score, play_count, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''', (
                    track.get('track_id', f'track_{datetime.now().timestamp()}'),
                    track.get('song_name'),
                    track.get('artist_name'),
                    track.get('album_name'),
                    track.get('language'),
                    track.get('popularity_score'),
                    track.get('play_count'),
                    datetime.now().isoformat(),
                    datetime.now().isoformat()
                ))
                stored_count += 1
            except Exception as e:
                print(f"Error storing track: {e}")
        
        conn.commit()
        conn.close()
        return stored_count
    
    def get_all_tracks(self) -> List[Dict]:
        """Retrieve all tracks from database"""
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        
        cursor.execute('SELECT * FROM tracks ORDER BY created_at DESC LIMIT 100')
        rows = cursor.fetchall()
        conn.close()
        
        return [dict(row) for row in rows]
    
    def log_pipeline_stage(self, stage: str, status: str, records: int, details: str = ''):
        """Log pipeline stage execution"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        cursor.execute('''
            INSERT INTO pipeline_logs (stage, status, records_count, timestamp, details)
            VALUES (?, ?, ?, ?, ?)
        ''', (stage, status, records, datetime.now().isoformat(), details))
        
        conn.commit()
        conn.close()
    
    def get_pipeline_logs(self) -> List[Dict]:
        """Get recent pipeline logs"""
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        
        cursor.execute('SELECT * FROM pipeline_logs ORDER BY timestamp DESC LIMIT 50')
        rows = cursor.fetchall()
        conn.close()
        
        return [dict(row) for row in rows]
