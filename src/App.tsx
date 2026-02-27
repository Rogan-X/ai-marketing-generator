/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import JSZip from 'jszip';
import { Upload, Download, Image as ImageIcon, Settings, Type, Palette, Layers, Type as TypeIcon, AlignLeft, AlignCenter, AlignRight, Trash2 } from 'lucide-react';

interface ImageItem {
  id: string;
  file: File;
  img: HTMLImageElement;
  fileName: string;
}

interface TextBlock {
  id: string;
  content: string;
  pos: { x: number; y: number };
  textAlign?: 'left' | 'center' | 'right';
}

const PRESET_COLORS = ['#ffffff', '#000000', '#ff3b30', '#ff2d55', '#ff9500', '#ffcc00', '#34c759', '#5ac8fa', '#007aff', '#5856d6', '#ffd700', '#ff69b4'];
const QUICK_SYMBOLS = [
  // 气泡/对话框
  '💬', '💭', '🗯️', '🗨️', '🗣️', '✉️', '📩', '📨', '📦', '🏷️',
  // 热门/网感
  '✨', '🔥', '💖', '🎁', '🎉', '👑', '🎀', '🛒', '🛍️', '💰', 
  // 黄油相机风格可爱/生活
  '☁️', '☀️', '🌙', '⭐', '🌈', '🌸', '🌷', '🌿', '🍀', '🍂',
  '☕', '🍵', '🍰', '🍓', '🍒', '🍉', '🍔', '🍟', '🍦', '🥂',
  '🐱', '🐶', '🐰', '🐻', '🐼', '🦋', '🐾', '🧸', '🎈', '🎨',
  // 情绪/氛围
  '💡', '📌', '📍', '🎵', '🎶', '🎬', '📸', '✈️', '🚗', '🚲',
  '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔',
  // 营销/文字符号
  '爆', '赞', '✅', '💯', '🆕', '🔥', '🔝', '🔔', '📢', '📣',
  '✦', '✧', '★', '☆', '♡', '♥', '♪', '♫', '☼', '☾',
  '「」', '【】', '《》', '『』', '（）', '“ ”', '—', '～', '…',
  '╭', '╮', '╰', '╯', '┌', '┐', '└', '┘',
  // 网感文字贴纸 (参考截图)
  '🙂2026你好', '📦包邮到家', '[分享今日。]', 'We are young.', 'okay.', 
  '↖真香', '☑️热量充值', '✅打卡', '✔️已完成', '⚪待完成', 
  '📍日常打卡', '💛喜欢的', '💭💛喜欢的', '#coffee break', '✨超绝震撼美味', 
  '💭想下班', '🛒省心加购', '✨纯炫耀', '🛍️随心配', '📍中山路',
  '💊超满足', '大满足！', '想吃汉堡🍔', '\\ 喜欢 /', '假期愉快',
  '#p大点事log', '前途辉煌', '[今日营业。]', '心情超棒！', '贴贴'
];

export default function App() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [textBlocks, setTextBlocks] = useState<TextBlock[]>([
    { id: 'default-1', content: '淡黄啫喱质地\n温和不刺激\n深层清洁不残留', pos: { x: 0.5, y: 0.8 }, textAlign: 'center' }
  ]);
  const [textColor, setTextColor] = useState('#ffffff');
  const [strokeColor, setStrokeColor] = useState('#000000');
  const [strokeWidth, setStrokeWidth] = useState(6);
  const [fontScale, setFontScale] = useState(5);
  const [fontFamily, setFontFamily] = useState('"PingFang SC", "Microsoft YaHei", sans-serif');
  const [overrides, setOverrides] = useState<Record<string, Record<string, { content?: string, pos?: { x: number, y: number }, textColor?: string, fontFamily?: string, strokeColor?: string, strokeWidth?: number, textAlign?: 'left' | 'center' | 'right' }>>>({});
  const [selectedBlock, setSelectedBlock] = useState<{ imageId: string, blockId: string } | null>(null);
  const canvasRefs = useRef<Map<string, HTMLCanvasElement>>(new Map());

  const handleRemoveImage = (id: string) => {
    setImages(prev => prev.filter(img => img.id !== id));
    setOverrides(prev => {
      const newOverrides = { ...prev };
      delete newOverrides[id];
      return newOverrides;
    });
    if (selectedBlock?.imageId === id) setSelectedBlock(null);
  };

  const handleDownloadSingle = (id: string, fileName: string) => {
    const canvas = canvasRefs.current.get(id);
    if (canvas) {
      const link = document.createElement('a');
      link.download = `edit_${fileName}`;
      link.href = canvas.toDataURL('image/jpeg', 0.9);
      link.click();
    }
  };

  const handleUpdateOverride = (imageId: string, blockId: string, newOverride: any) => {
    setOverrides(prev => {
      const imageOverrides = prev[imageId] || {};
      const blockOverride = imageOverrides[blockId] || {};
      return {
        ...prev,
        [imageId]: {
          ...imageOverrides,
          [blockId]: { ...blockOverride, ...newOverride }
        }
      };
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const newImages: ImageItem[] = [];
    for (const file of files) {
      const img = await loadImage(file);
      newImages.push({
        id: Math.random().toString(36).substring(7),
        file,
        img,
        fileName: file.name,
      });
    }
    setImages(newImages);
  };

  const loadImage = (file: File): Promise<HTMLImageElement> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const downloadAll = async () => {
    if (images.length === 0) return;
    
    const zip = new JSZip();
    const folder = zip.folder('marketing_results');
    if (!folder) return;

    images.forEach((item) => {
      const canvas = canvasRefs.current.get(item.id);
      if (canvas) {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        const base64Data = dataUrl.replace(/^data:image\/(png|jpeg);base64,/, '');
        folder.file(`edit_${item.fileName}`, base64Data, { base64: true });
      }
    });

    const content = await zip.generateAsync({ type: 'blob' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(content);
    link.download = `批量生成结果_${new Date().getTime()}.zip`;
    link.click();
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-900 text-slate-200 font-sans">
      {/* Sidebar */}
      <div className="w-96 bg-slate-800 border-r border-slate-700 flex flex-col shrink-0">
        <div className="p-5 border-b border-slate-700 text-lg font-bold flex items-center gap-2">
          <ImageIcon className="w-6 h-6 text-indigo-500" />
          📸 批量图文融合系统
        </div>
        
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Selected Block Card */}
          {selectedBlock && (
            <div className="bg-indigo-900/40 rounded-xl p-4 border border-indigo-500/50 shadow-[0_0_15px_rgba(99,102,241,0.1)]">
              <div className="flex justify-between items-center mb-3">
                <label className="text-sm text-indigo-300 font-medium flex items-center gap-2">
                  <TypeIcon className="w-4 h-4" /> 🎯 当前选中文字调整
                </label>
                <button 
                  onClick={() => {
                    setOverrides(prev => {
                      const newOverrides = { ...prev };
                      if (newOverrides[selectedBlock.imageId]) {
                        const imgOverrides = { ...newOverrides[selectedBlock.imageId] };
                        delete imgOverrides[selectedBlock.blockId];
                        newOverrides[selectedBlock.imageId] = imgOverrides;
                      }
                      return newOverrides;
                    });
                  }}
                  className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-2 py-1 rounded transition-colors"
                >
                  恢复全局
                </button>
              </div>
              
              {(() => {
                const blockOverride = overrides[selectedBlock.imageId]?.[selectedBlock.blockId] || {};
                const globalBlock = textBlocks.find(t => t.id === selectedBlock.blockId);
                const currentContent = blockOverride.content ?? globalBlock?.content ?? '';
                const currentTextColor = blockOverride.textColor || textColor;
                const currentStrokeColor = blockOverride.strokeColor || strokeColor;
                const currentStrokeWidth = blockOverride.strokeWidth ?? strokeWidth;
                const currentFontFamily = blockOverride.fontFamily || fontFamily;
                const currentAlign = blockOverride.textAlign || globalBlock?.textAlign || 'center';

                return (
                  <>
                    <div className="mb-3">
                      <label className="block text-xs text-indigo-300/70 mb-1">独立对齐方式</label>
                      <div className="flex gap-1 bg-slate-800/50 p-1 rounded-lg w-fit border border-indigo-500/20">
                        <button onClick={() => handleUpdateOverride(selectedBlock.imageId, selectedBlock.blockId, { textAlign: 'left' })} className={`p-1.5 rounded ${currentAlign === 'left' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:bg-slate-700'}`}><AlignLeft className="w-4 h-4"/></button>
                        <button onClick={() => handleUpdateOverride(selectedBlock.imageId, selectedBlock.blockId, { textAlign: 'center' })} className={`p-1.5 rounded ${currentAlign === 'center' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:bg-slate-700'}`}><AlignCenter className="w-4 h-4"/></button>
                        <button onClick={() => handleUpdateOverride(selectedBlock.imageId, selectedBlock.blockId, { textAlign: 'right' })} className={`p-1.5 rounded ${currentAlign === 'right' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:bg-slate-700'}`}><AlignRight className="w-4 h-4"/></button>
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="block text-xs text-indigo-300/70 mb-1">独立文案内容</label>
                      <textarea 
                        value={currentContent}
                        onChange={(e) => handleUpdateOverride(selectedBlock.imageId, selectedBlock.blockId, { content: e.target.value })}
                        className="w-full h-16 bg-slate-900 border border-indigo-500/30 text-white rounded-md p-2 resize-y focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm"
                      />
                      <div className="flex flex-wrap gap-1 mt-2 max-h-32 overflow-y-auto p-1 bg-slate-900/50 rounded border border-indigo-500/20 scrollbar-thin scrollbar-thumb-slate-600">
                        {QUICK_SYMBOLS.map(sym => (
                          <button
                            key={sym}
                            onClick={() => handleUpdateOverride(selectedBlock.imageId, selectedBlock.blockId, { content: currentContent + sym })}
                            className="text-xs bg-slate-800 hover:bg-slate-700 px-2 py-1 flex items-center justify-center rounded cursor-pointer shrink-0 text-slate-200 border border-slate-700"
                          >
                            {sym}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="block text-xs text-indigo-300/70 mb-1">独立文字颜色</label>
                      <div className="flex items-center gap-2 mb-2">
                        <input 
                          type="color" 
                          value={currentTextColor}
                          onChange={(e) => handleUpdateOverride(selectedBlock.imageId, selectedBlock.blockId, { textColor: e.target.value })}
                          className="w-6 h-6 rounded cursor-pointer border-0 p-0 bg-transparent"
                        />
                        <span className="text-xs text-slate-300 uppercase">{currentTextColor}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PRESET_COLORS.map(c => (
                          <button 
                            key={c} 
                            onClick={() => handleUpdateOverride(selectedBlock.imageId, selectedBlock.blockId, { textColor: c })} 
                            className={`w-4 h-4 rounded-full border shadow-sm ${currentTextColor === c ? 'border-white scale-110' : 'border-slate-600 hover:scale-110'} transition-transform`} 
                            style={{backgroundColor: c}} 
                            title={c} 
                          />
                        ))}
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="block text-xs text-indigo-300/70 mb-1">独立描边颜色</label>
                      <div className="flex items-center gap-2 mb-2">
                        <input 
                          type="color" 
                          value={currentStrokeColor}
                          onChange={(e) => handleUpdateOverride(selectedBlock.imageId, selectedBlock.blockId, { strokeColor: e.target.value })}
                          className="w-6 h-6 rounded cursor-pointer border-0 p-0 bg-transparent"
                        />
                        <span className="text-xs text-slate-300 uppercase">{currentStrokeColor}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PRESET_COLORS.map(c => (
                          <button 
                            key={c} 
                            onClick={() => handleUpdateOverride(selectedBlock.imageId, selectedBlock.blockId, { strokeColor: c })} 
                            className={`w-4 h-4 rounded-full border shadow-sm ${currentStrokeColor === c ? 'border-white scale-110' : 'border-slate-600 hover:scale-110'} transition-transform`} 
                            style={{backgroundColor: c}} 
                            title={c} 
                          />
                        ))}
                      </div>
                    </div>

                    <div className="mb-3">
                      <div className="flex justify-between items-center mb-1">
                        <label className="block text-xs text-indigo-300/70">独立描边粗细</label>
                        <span className="text-xs text-indigo-300/70">{currentStrokeWidth}px</span>
                      </div>
                      <input 
                        type="range" 
                        min="0" max="20" step="1" 
                        value={currentStrokeWidth}
                        onChange={(e) => handleUpdateOverride(selectedBlock.imageId, selectedBlock.blockId, { strokeWidth: parseInt(e.target.value) })}
                        className="w-full accent-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-indigo-300/70 mb-1">独立字体款式</label>
                      <select
                        value={currentFontFamily}
                        onChange={(e) => handleUpdateOverride(selectedBlock.imageId, selectedBlock.blockId, { fontFamily: e.target.value })}
                        className="w-full bg-slate-900 border border-indigo-500/30 text-white rounded-md p-2 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                      >
                        <optgroup label="基础字体">
                          <option value='"PingFang SC", "Microsoft YaHei", sans-serif'>无衬线体 (黑体/雅黑)</option>
                          <option value='"SimSun", "STSong", serif'>衬线体 (宋体)</option>
                          <option value='"KaiTi", "STKaiti", serif'>楷体</option>
                          <option value='"SimHei", "STHeiti", sans-serif'>粗黑体</option>
                          <option value='"FangSong", "STFangsong", serif'>仿宋</option>
                        </optgroup>
                        <optgroup label="云端精选字体 (推荐)">
                          <option value='"ZCOOL QingKe HuangYou", cursive'>黄油体 (海报/粗体)</option>
                          <option value='"ZCOOL KuaiLe", cursive'>快乐体 (可爱/活泼)</option>
                          <option value='"ZCOOL XiaoWei", serif'>小薇体 (优雅/文艺)</option>
                          <option value='"Ma Shan Zheng", cursive'>毛笔楷书 (大气/国风)</option>
                          <option value='"Zhi Mang Xing", cursive'>志莽行书 (狂放/书法)</option>
                          <option value='"Long Cang", cursive'>龙藏体 (艺术/手写)</option>
                          <option value='"Liu Jian Mao Cao", cursive'>毛草体 (草书/连笔)</option>
                        </optgroup>
                        <optgroup label="网感/设计字体 (需系统支持)">
                          <option value='"STYuanti", "Yuanti SC", "Varela Round", sans-serif'>圆体 (可爱/亲和)</option>
                          <option value='"STHupo", "Hannotate SC", "Impact", sans-serif'>琥珀/海报 (醒目/夸张)</option>
                          <option value='"STXingkai", "Xingkai SC", cursive'>行楷 (国风/飘逸)</option>
                          <option value='"Comic Sans MS", "Chalkboard SE", cursive'>手写体 (活泼/日常)</option>
                          <option value='"Courier New", monospace'>打字机 (复古/像素)</option>
                        </optgroup>
                      </select>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {/* Upload Card */}
          <div className="bg-slate-900/40 rounded-xl p-4 border border-slate-700">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-slate-400 font-medium flex items-center gap-2">
                <Upload className="w-4 h-4" /> 1. 上传图片素材 (多选)
              </label>
              {images.length > 0 && (
                <button onClick={() => { setImages([]); setOverrides({}); setSelectedBlock(null); }} className="text-xs text-slate-500 hover:text-red-400 transition-colors">
                  清空全部
                </button>
              )}
            </div>
            <input 
              type="file" 
              accept="image/*" 
              multiple 
              onChange={handleFileUpload}
              className="block w-full text-sm text-slate-400
                file:mr-4 file:py-2 file:px-4
                file:rounded-md file:border-0
                file:text-sm file:font-semibold
                file:bg-indigo-500 file:text-white
                hover:file:bg-indigo-600
                cursor-pointer"
            />
          </div>

          {/* Text Config Card */}
          <div className="bg-slate-900/40 rounded-xl p-4 border border-slate-700">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-slate-400 font-medium flex items-center gap-2">
                <Type className="w-4 h-4" /> 2. 文案配置 (可添加多条)
              </label>
              <button 
                onClick={() => setTextBlocks([...textBlocks, { id: Math.random().toString(36).substring(7), content: '新文案', pos: { x: 0.5, y: 0.5 } }])}
                className="text-xs bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30 px-2 py-1 rounded transition-colors"
              >
                + 添加文案
              </button>
            </div>
            
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {textBlocks.map((tb, index) => (
                <div key={tb.id} className="relative group bg-slate-800/50 p-2 rounded-lg border border-slate-700/50">
                  <textarea 
                    value={tb.content}
                    onChange={(e) => {
                      const newBlocks = [...textBlocks];
                      newBlocks[index].content = e.target.value;
                      setTextBlocks(newBlocks);
                    }}
                    className="w-full h-16 bg-slate-900 border border-slate-600 text-white rounded-md p-2 pr-8 resize-y focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm"
                  />
                  <div className="flex flex-wrap gap-1 mt-2 max-h-32 overflow-y-auto p-1 bg-slate-900/50 rounded border border-slate-700/50 scrollbar-thin scrollbar-thumb-slate-600">
                    {QUICK_SYMBOLS.map(sym => (
                      <button
                        key={sym}
                        onClick={() => {
                          const newBlocks = [...textBlocks];
                          newBlocks[index].content += sym;
                          setTextBlocks(newBlocks);
                        }}
                        className="text-xs bg-slate-700 hover:bg-slate-600 px-2 py-1 flex items-center justify-center rounded cursor-pointer shrink-0 text-slate-200"
                      >
                        {sym}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between items-center mt-2">
                    <div className="flex gap-1 bg-slate-900/50 p-1 rounded border border-slate-700/50">
                      <button onClick={() => { const nb = [...textBlocks]; nb[index].textAlign = 'left'; setTextBlocks(nb); }} className={`p-1 rounded ${tb.textAlign === 'left' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:bg-slate-700'}`} title="左对齐"><AlignLeft className="w-3.5 h-3.5"/></button>
                      <button onClick={() => { const nb = [...textBlocks]; nb[index].textAlign = 'center'; setTextBlocks(nb); }} className={`p-1 rounded ${tb.textAlign === 'center' || !tb.textAlign ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:bg-slate-700'}`} title="居中对齐"><AlignCenter className="w-3.5 h-3.5"/></button>
                      <button onClick={() => { const nb = [...textBlocks]; nb[index].textAlign = 'right'; setTextBlocks(nb); }} className={`p-1 rounded ${tb.textAlign === 'right' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:bg-slate-700'}`} title="右对齐"><AlignRight className="w-3.5 h-3.5"/></button>
                    </div>
                    {textBlocks.length > 1 && (
                      <button 
                        onClick={() => setTextBlocks(textBlocks.filter(t => t.id !== tb.id))}
                        className="text-slate-500 hover:text-red-400 transition-colors bg-slate-900 rounded-full p-1.5 border border-slate-700/50"
                        title="删除此文案"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Visual Settings Card */}
          <div className="bg-slate-900/40 rounded-xl p-4 border border-slate-700">
            <label className="block text-sm text-slate-400 mb-4 font-medium flex items-center gap-2">
              <Settings className="w-4 h-4" /> 3. 视觉规范设置
            </label>
            
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1 flex items-center gap-1">
                  <Palette className="w-3 h-3" /> 文字颜色
                </label>
                <div className="flex items-center gap-2 mb-2">
                  <input 
                    type="color" 
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer border-0 p-0 bg-transparent"
                  />
                  <span className="text-xs text-slate-300 uppercase">{textColor}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_COLORS.map(c => (
                    <button 
                      key={c} 
                      onClick={() => setTextColor(c)} 
                      className={`w-5 h-5 rounded-full border shadow-sm ${textColor === c ? 'border-white scale-110' : 'border-slate-600 hover:scale-110'} transition-transform`} 
                      style={{backgroundColor: c}} 
                      title={c} 
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1 flex items-center gap-1">
                  <Palette className="w-3 h-3" /> 描边颜色
                </label>
                <div className="flex items-center gap-2 mb-2">
                  <input 
                    type="color" 
                    value={strokeColor}
                    onChange={(e) => setStrokeColor(e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer border-0 p-0 bg-transparent"
                  />
                  <span className="text-xs text-slate-300 uppercase">{strokeColor}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_COLORS.map(c => (
                    <button 
                      key={c} 
                      onClick={() => setStrokeColor(c)} 
                      className={`w-5 h-5 rounded-full border shadow-sm ${strokeColor === c ? 'border-white scale-110' : 'border-slate-600 hover:scale-110'} transition-transform`} 
                      style={{backgroundColor: c}} 
                      title={c} 
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="mb-4">
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs text-slate-400 flex items-center gap-1">
                  <Layers className="w-3 h-3" /> 描边粗细
                </label>
                <span className="text-xs text-slate-300">{strokeWidth}px</span>
              </div>
              <input 
                type="range" 
                min="0" max="20" step="1" 
                value={strokeWidth}
                onChange={(e) => setStrokeWidth(parseInt(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>

            <div className="mb-4">
              <label className="block text-xs text-slate-400 mb-1 flex items-center gap-1">
                <TypeIcon className="w-3 h-3" /> 字体款式
              </label>
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value)}
                className="w-full bg-slate-900 border border-slate-600 text-white rounded-md p-2 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              >
                <optgroup label="基础字体">
                  <option value='"PingFang SC", "Microsoft YaHei", sans-serif'>无衬线体 (黑体/雅黑)</option>
                  <option value='"SimSun", "STSong", serif'>衬线体 (宋体)</option>
                  <option value='"KaiTi", "STKaiti", serif'>楷体</option>
                  <option value='"SimHei", "STHeiti", sans-serif'>粗黑体</option>
                  <option value='"FangSong", "STFangsong", serif'>仿宋</option>
                </optgroup>
                <optgroup label="云端精选字体 (推荐)">
                  <option value='"ZCOOL QingKe HuangYou", cursive'>黄油体 (海报/粗体)</option>
                  <option value='"ZCOOL KuaiLe", cursive'>快乐体 (可爱/活泼)</option>
                  <option value='"ZCOOL XiaoWei", serif'>小薇体 (优雅/文艺)</option>
                  <option value='"Ma Shan Zheng", cursive'>毛笔楷书 (大气/国风)</option>
                  <option value='"Zhi Mang Xing", cursive'>志莽行书 (狂放/书法)</option>
                  <option value='"Long Cang", cursive'>龙藏体 (艺术/手写)</option>
                  <option value='"Liu Jian Mao Cao", cursive'>毛草体 (草书/连笔)</option>
                </optgroup>
                <optgroup label="网感/设计字体 (需系统支持)">
                  <option value='"STYuanti", "Yuanti SC", "Varela Round", sans-serif'>圆体 (可爱/亲和)</option>
                  <option value='"STHupo", "Hannotate SC", "Impact", sans-serif'>琥珀/海报 (醒目/夸张)</option>
                  <option value='"STXingkai", "Xingkai SC", cursive'>行楷 (国风/飘逸)</option>
                  <option value='"Comic Sans MS", "Chalkboard SE", cursive'>手写体 (活泼/日常)</option>
                  <option value='"Courier New", monospace'>打字机 (复古/像素)</option>
                </optgroup>
              </select>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs text-slate-400 flex items-center gap-1">
                  <TypeIcon className="w-3 h-3" /> 字体比例 (%)
                </label>
                <span className="text-xs text-slate-300">{fontScale}%</span>
              </div>
              <input 
                type="range" 
                min="2" max="10" step="1" 
                value={fontScale}
                onChange={(e) => setFontScale(parseInt(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-slate-700 bg-slate-800">
          <button 
            onClick={downloadAll}
            disabled={images.length === 0}
            className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <Download className="w-5 h-5" />
            打包下载全部图片
          </button>
        </div>
      </div>

      {/* Main Preview Area */}
      <div className="flex-1 p-6 overflow-y-auto bg-slate-950">
        {images.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-500">
            <ImageIcon className="w-16 h-16 mb-4 opacity-20" />
            <p>请在左侧上传图片进行预览</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {images.map((item) => (
              <CanvasPreview 
                key={item.id}
                item={item}
                textBlocks={textBlocks}
                globalTextColor={textColor}
                globalStrokeColor={strokeColor}
                globalStrokeWidth={strokeWidth}
                fontScale={fontScale}
                globalFontFamily={fontFamily}
                overrides={overrides[item.id] || {}}
                selectedBlockId={selectedBlock?.imageId === item.id ? selectedBlock.blockId : null}
                onSelectBlock={(blockId) => setSelectedBlock(blockId ? { imageId: item.id, blockId } : null)}
                onUpdateOverride={(blockId, override) => handleUpdateOverride(item.id, blockId, override)}
                onRemove={() => handleRemoveImage(item.id)}
                onDownload={() => handleDownloadSingle(item.id, item.fileName)}
                onCanvasReady={(canvas) => {
                  canvasRefs.current.set(item.id, canvas);
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface CanvasPreviewProps {
  item: ImageItem;
  textBlocks: TextBlock[];
  globalTextColor: string;
  globalStrokeColor: string;
  globalStrokeWidth: number;
  fontScale: number;
  globalFontFamily: string;
  overrides: Record<string, { content?: string, pos?: { x: number, y: number }, textColor?: string, fontFamily?: string, strokeColor?: string, strokeWidth?: number, textAlign?: 'left' | 'center' | 'right' }>;
  selectedBlockId: string | null;
  onSelectBlock: (blockId: string | null) => void;
  onUpdateOverride: (blockId: string, override: { content?: string, pos?: { x: number, y: number }, textColor?: string, fontFamily?: string, strokeColor?: string, strokeWidth?: number, textAlign?: 'left' | 'center' | 'right' }) => void;
  onRemove: () => void;
  onDownload: () => void;
  onCanvasReady: (canvas: HTMLCanvasElement) => void;
}

function CanvasPreview({ item, textBlocks, globalTextColor, globalStrokeColor, globalStrokeWidth, fontScale, globalFontFamily, overrides, selectedBlockId, onSelectBlock, onUpdateOverride, onRemove, onDownload, onCanvasReady }: CanvasPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bboxesRef = useRef<Record<string, { x: number, y: number, w: number, h: number }>>({});
  const [dragInfo, setDragInfo] = useState<{ isDragging: boolean, startX: number, startY: number, textId: string, initialPos: {x: number, y: number} } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { img } = item;
    
    // Maintain original image resolution
    canvas.width = img.width;
    canvas.height = img.height;
    
    // 1. Draw original image
    ctx.drawImage(img, 0, 0);

    bboxesRef.current = {};

    textBlocks.forEach(tb => {
      const override = overrides[tb.id] || {};
      const content = override.content ?? tb.content;
      const texts = content.split('\n').filter(t => t.trim() !== '');
      if (texts.length === 0) return;

      const pos = override.pos || tb.pos;
      const textColor = override.textColor || globalTextColor;
      const strokeColor = override.strokeColor || globalStrokeColor;
      const strokeWidth = override.strokeWidth ?? globalStrokeWidth;
      const fontFamily = override.fontFamily || globalFontFamily;

      // 2. Calculate style parameters
      const fontSize = canvas.width * (fontScale / 100);
      const padding = fontSize * 0.8;
      const lineHeight = fontSize * 1.4;
      const rectHeight = texts.length * lineHeight + padding * 2;
      const rectY = canvas.height * pos.y;
      const centerX = canvas.width * pos.x;

      ctx.font = `bold ${fontSize}px ${fontFamily}`;
      let maxTextWidth = 0;
      texts.forEach(t => {
        const w = ctx.measureText(t).width;
        if (w > maxTextWidth) maxTextWidth = w;
      });

      bboxesRef.current[tb.id] = {
        x: centerX - maxTextWidth / 2 - padding,
        y: rectY,
        w: maxTextWidth + padding * 2,
        h: rectHeight
      };

      // 3. Draw text with stroke
      const align = override.textAlign || tb.textAlign || 'center';
      ctx.textAlign = align;
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;

      let drawX = centerX;
      if (align === 'left') drawX = centerX - maxTextWidth / 2;
      if (align === 'right') drawX = centerX + maxTextWidth / 2;

      texts.forEach((t, i) => {
        const y = rectY + padding + (i + 0.8) * lineHeight;
        
        // Draw stroke first
        if (strokeWidth > 0) {
          ctx.lineWidth = strokeWidth * (canvas.width / 800); // Scale stroke with image size
          ctx.strokeStyle = strokeColor;
          ctx.strokeText(t, drawX, y);
        }
        
        // Draw fill
        ctx.fillStyle = textColor;
        ctx.fillText(t, drawX, y);
      });

      // 4. Draw selection border
      if (selectedBlockId === tb.id) {
        ctx.strokeStyle = '#818cf8'; // indigo-400
        ctx.setLineDash([15, 10]);
        ctx.lineWidth = Math.max(2, canvas.width * 0.005);
        ctx.strokeRect(bboxesRef.current[tb.id].x, bboxesRef.current[tb.id].y, bboxesRef.current[tb.id].w, bboxesRef.current[tb.id].h);
        ctx.setLineDash([]);
      }
    });

    onCanvasReady(canvas);
  }, [item, textBlocks, globalTextColor, globalStrokeColor, globalStrokeWidth, fontScale, globalFontFamily, overrides, selectedBlockId, onCanvasReady]);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const bboxes = bboxesRef.current;
    const blockIds = [...textBlocks].reverse().map(tb => tb.id);
    
    let clickedBlockId: string | null = null;

    for (const id of blockIds) {
      const bbox = bboxes[id];
      if (bbox && x >= bbox.x && x <= bbox.x + bbox.w && y >= bbox.y && y <= bbox.y + bbox.h) {
        const tb = textBlocks.find(t => t.id === id);
        if (tb) {
          clickedBlockId = id;
          const override = overrides[id] || {};
          const currentPos = override.pos || tb.pos;
          setDragInfo({
            isDragging: true,
            startX: e.clientX,
            startY: e.clientY,
            textId: id,
            initialPos: { ...currentPos }
          });
          break;
        }
      }
    }
    
    onSelectBlock(clickedBlockId);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    if (!dragInfo?.isDragging) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;
      
      let isHovering = false;
      for (const bbox of Object.values(bboxesRef.current)) {
        if (x >= bbox.x && x <= bbox.x + bbox.w && y >= bbox.y && y <= bbox.y + bbox.h) {
          isHovering = true;
          break;
        }
      }
      canvas.style.cursor = isHovering ? 'grab' : 'default';
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const dx = e.clientX - dragInfo.startX;
    const dy = e.clientY - dragInfo.startY;

    const relDx = dx / rect.width;
    const relDy = dy / rect.height;

    onUpdateOverride(dragInfo.textId, {
      pos: {
        x: Math.max(0, Math.min(1, dragInfo.initialPos.x + relDx)),
        y: Math.max(0, Math.min(1, dragInfo.initialPos.y + relDy))
      }
    });
    
    canvas.style.cursor = 'grabbing';
  };

  const handleMouseUp = () => {
    if (dragInfo) {
      setDragInfo(null);
      if (canvasRef.current) canvasRef.current.style.cursor = 'grab';
    }
  };

  return (
    <div className="bg-slate-800 rounded-xl p-3 border border-slate-700 flex flex-col relative group">
      <div className="absolute top-5 right-5 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
        <button onClick={onDownload} className="bg-slate-900/80 hover:bg-indigo-500 text-white p-1.5 rounded-md backdrop-blur-sm transition-colors" title="下载单图">
          <Download className="w-4 h-4" />
        </button>
        <button onClick={onRemove} className="bg-slate-900/80 hover:bg-red-500 text-white p-1.5 rounded-md backdrop-blur-sm transition-colors" title="移除图片">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      <canvas 
        ref={canvasRef} 
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="w-full h-auto rounded-lg bg-black mb-2 touch-none"
      />
      <span className="block text-xs text-slate-400 text-center truncate px-2" title={item.fileName}>
        {item.fileName}
      </span>
    </div>
  );
}
