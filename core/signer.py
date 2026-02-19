#!/usr/bin/env python3
"""
SignForge Core - 代码签署引擎
"""

import hashlib
import hmac
import json
import os
import subprocess
from datetime import datetime
from pathlib import Path
from typing import Optional, Dict, Any

class SignForge:
    """SignForge 签名引擎"""
    
    def __init__(self, secret_key: Optional[str] = None):
        self.secret_key = secret_key or os.environ.get('SIGNFORGE_KEY', 'default-key')
        
    def get_file_hash(self, file_path: str) -> str:
        """计算文件 SHA256 哈希"""
        sha256 = hashlib.sha256()
        with open(file_path, 'rb') as f:
            for chunk in iter(lambda: f.read(8192), b''):
                sha256.update(chunk)
        return sha256.hexdigest()
    
    def get_commit_info(self) -> Dict[str, str]:
        """获取当前 commit 信息"""
        try:
            result = subprocess.run(
                ['git', 'log', '-1', '--pretty=format:%H|%an|%ae|%at|%s'],
                capture_output=True, text=True, check=True
            )
            parts = result.stdout.strip().split('|')
            return {
                'commit_hash': parts[0] if len(parts) > 0 else '',
                'author_name': parts[1] if len(parts) > 1 else '',
                'author_email': parts[2] if len(parts) > 2 else '',
                'timestamp': parts[3] if len(parts) > 3 else '',
                'message': parts[4] if len(parts) > 4 else ''
            }
        except Exception as e:
            return {'error': str(e)}
    
    def get_changed_files(self) -> list:
        """获取变更文件列表"""
        try:
            result = subprocess.run(
                ['git', 'diff', '--name-only', 'HEAD~1', 'HEAD'],
                capture_output=True, text=True, check=True
            )
            return result.stdout.strip().split('\n') if result.stdout.strip() else []
        except:
            return []
    
    def sign_commit(self, commit_hash: Optional[str] = None) -> Dict[str, Any]:
        """签名 commit"""
        if not commit_hash:
            info = self.get_commit_info()
            commit_hash = info.get('commit_hash', '')
        
        # 创建签名数据
        sign_data = {
            'commit_hash': commit_hash,
            'timestamp': datetime.utcnow().isoformat(),
            'signer': 'SignForge',
            'version': '1.0.0'
        }
        
        # 计算签名
        data_str = json.dumps(sign_data, sort_keys=True)
        signature = hmac.new(
            self.secret_key.encode(),
            data_str.encode(),
            hashlib.sha256
        ).hexdigest()
        
        sign_data['signature'] = signature
        
        return sign_data
    
    def verify_signature(self, sign_data: Dict[str, Any]) -> bool:
        """验证签名"""
        if 'signature' not in sign_data:
            return False
        
        expected_sig = sign_data.pop('signature')
        data_str = json.dumps(sign_data, sort_keys=True)
        actual_sig = hmac.new(
            self.secret_key.encode(),
            data_str.encode(),
            hashlib.sha256
        ).hexdigest()
        
        return hmac.compare_digest(expected_sig, actual_sig)
    
    def save_signature(self, sign_data: Dict[str, Any], output_dir: str = '.signforge'):
        """保存签名到文件"""
        os.makedirs(output_dir, exist_ok=True)
        commit_hash = sign_data.get('commit_hash', 'unknown')
        output_file = os.path.join(output_dir, f'{commit_hash}.sig')
        
        with open(output_file, 'w') as f:
            json.dump(sign_data, f, indent=2)
        
        return output_file

# CLI 入口
if __name__ == '__main__':
    import sys
    
    sf = SignForge()
    
    if len(sys.argv) < 2:
        print("Usage: signer.py <sign|verify>")
        sys.exit(1)
    
    command = sys.argv[1]
    
    if command == 'sign':
        result = sf.sign_commit()
        output = sf.save_signature(result)
        print(f"✅ Signed commit: {result['commit_hash']}")
        print(f"📁 Signature saved to: {output}")
    
    elif command == 'verify':
        if len(sys.argv) < 3:
            print("Usage: signer.py verify <signature_file>")
            sys.exit(1)
        
        with open(sys.argv[2], 'r') as f:
            sign_data = json.load(f)
        
        if sf.verify_signature(sign_data):
            print(f"✅ Signature valid for commit: {sign_data['commit_hash']}")
        else:
            print(f"❌ Signature invalid!")
            sys.exit(1)
