import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';

// 签名数据接口
interface SignData {
    commit_hash: string;
    author: string;
    email: string;
    timestamp: string;
    signer: string;
    version: string;
    signature: string;
}

// SignForge 核心类
class SignForgeCore {
    private secretKey: string;

    constructor() {
        const config = vscode.workspace.getConfiguration('signforge');
        this.secretKey = config.get<string>('secretKey') || process.env.SIGNFORGE_KEY || 'default-key';
    }

    // 获取当前 commit 信息
    async getCommitInfo(): Promise<{ hash: string; author: string; email: string; message: string }> {
        return new Promise((resolve, reject) => {
            cp.exec('git log -1 --pretty=format:"%H|%an|%ae|%s"', (err, stdout) => {
                if (err) {
                    reject(err);
                } else {
                    const parts = stdout.trim().split('|');
                    resolve({
                        hash: parts[0] || '',
                        author: parts[1] || '',
                        email: parts[2] || '',
                        message: parts[3] || ''
                    });
                }
            });
        });
    }

    // 签名
    async sign(): Promise<SignData> {
        const info = await this.getCommitInfo();
        
        const signData: SignData = {
            commit_hash: info.hash,
            author: info.author,
            email: info.email,
            timestamp: new Date().toISOString(),
            signer: 'SignForge-VSCode',
            version: '1.0.0',
            signature: ''
        };

        // 计算签名
        const dataStr = JSON.stringify(signData, Object.keys(signData).filter(k => k !== 'signature').sort());
        signData.signature = crypto
            .createHmac('sha256', this.secretKey)
            .update(dataStr)
            .digest('hex');

        return signData;
    }

    // 验证
    verify(signData: SignData): boolean {
        const signature = signData.signature;
        const dataToVerify = { ...signData };
        delete (dataToVerify as any).signature;
        
        const dataStr = JSON.stringify(dataToVerify, Object.keys(dataToVerify).sort());
        const expectedSig = crypto
            .createHmac('sha256', this.secretKey)
            .update(dataStr)
            .digest('hex');

        return signature === expectedSig;
    }

    // 保存签名
    saveSignature(signData: SignData): string {
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            throw new Error('No workspace folder');
        }

        const signforgeDir = path.join(workspaceFolder.uri.fsPath, '.signforge');
        if (!fs.existsSync(signforgeDir)) {
            fs.mkdirSync(signforgeDir, { recursive: true });
        }

        const filePath = path.join(signforgeDir, `${signData.commit_hash}.sig`);
        fs.writeFileSync(filePath, JSON.stringify(signData, null, 2));

        return filePath;
    }
}

// 扩展激活
export function activate(context: vscode.ExtensionContext) {
    console.log('SignForge extension is now active!');

    const sf = new SignForgeCore();
    const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.text = '$(shield) SignForge';
    statusBarItem.tooltip = 'SignForge: Click to sign';
    statusBarItem.command = 'signforge.sign';
    statusBarItem.show();

    // 签名命令
    const signCommand = vscode.commands.registerCommand('signforge.sign', async () => {
        try {
            const signData = await sf.sign();
            const filePath = sf.saveSignature(signData);
            
            const config = vscode.workspace.getConfiguration('signforge');
            if (config.get<boolean>('showNotifications')) {
                vscode.window.showInformationMessage(
                    `✅ SignForge: Commit signed! ${signData.commit_hash.substring(0, 8)}`
                );
            }
        } catch (error) {
            vscode.window.showErrorMessage(`SignForge Error: ${error}`);
        }
    });

    // 验证命令
    const verifyCommand = vscode.commands.registerCommand('signforge.verify', async () => {
        try {
            const info = await sf.getCommitInfo();
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
            
            if (!workspaceFolder) {
                vscode.window.showErrorMessage('No workspace folder');
                return;
            }

            const sigPath = path.join(
                workspaceFolder.uri.fsPath,
                '.signforge',
                `${info.hash}.sig`
            );

            if (!fs.existsSync(sigPath)) {
                vscode.window.showWarningMessage('No signature found for this commit');
                return;
            }

            const signData: SignData = JSON.parse(fs.readFileSync(sigPath, 'utf-8'));
            const isValid = sf.verify(signData);

            if (isValid) {
                vscode.window.showInformationMessage('✅ Signature verified!');
                statusBarItem.text = '$(check) SignForge';
            } else {
                vscode.window.showErrorMessage('❌ Signature invalid!');
                statusBarItem.text = '$(x) SignForge';
            }
        } catch (error) {
            vscode.window.showErrorMessage(`Verify Error: ${error}`);
        }
    });

    // 历史命令
    const historyCommand = vscode.commands.registerCommand('signforge.history', async () => {
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        
        if (!workspaceFolder) {
            vscode.window.showErrorMessage('No workspace folder');
            return;
        }

        const signforgeDir = path.join(workspaceFolder.uri.fsPath, '.signforge');
        
        if (!fs.existsSync(signforgeDir)) {
            vscode.window.showInformationMessage('No signatures found');
            return;
        }

        const files = fs.readdirSync(signforgeDir).filter(f => f.endsWith('.sig'));
        
        const items = files.map(f => {
            const data: SignData = JSON.parse(fs.readFileSync(path.join(signforgeDir, f), 'utf-8'));
            return {
                label: data.commit_hash.substring(0, 8),
                description: `${data.author} - ${data.timestamp}`,
                detail: data.signature.substring(0, 16) + '...'
            };
        });

        const selected = await vscode.window.showQuickPick(items, {
            placeHolder: 'Select a signature to view'
        });

        if (selected) {
            vscode.window.showInformationMessage(`Selected: ${selected.label}`);
        }
    });

    context.subscriptions.push(signCommand, verifyCommand, historyCommand, statusBarItem);
}

export function deactivate() {
    console.log('SignForge extension deactivated');
}
