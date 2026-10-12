
import React from 'react';
import { X, Trash2, Calendar, FolderHeart, History } from 'lucide-react';
import { SavedCollection } from '../types';

interface GalleryOverlayProps {
  collections: SavedCollection[];
  onClose: () => void;
  onLoad: (collection: SavedCollection) => void;
  onDelete: (id: string) => void;
}

const GalleryOverlay: React.FC<GalleryOverlayProps> = ({ collections, onClose, onLoad, onDelete }) => {
  return (
    <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-[60] flex items-center justify-end" onClick={onClose}>
      <div 
        className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-6 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-600 rounded-lg flex items-center justify-center text-white">
              <FolderHeart size={20} />
            </div>
            <div>
              <h2 className="text-xl font-serif font-bold text-stone-800">Collection Gallery</h2>
              <p className="text-[10px] text-stone-400 font-mono uppercase tracking-widest leading-none">Your Saved Archives</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-stone-200 rounded-full transition-colors text-stone-400 hover:text-stone-600"
          >
            <X size={24} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {collections.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-stone-300 space-y-4">
              <History size={64} strokeWidth={1} />
              <div className="text-center">
                <p className="font-serif italic text-lg text-stone-500">Your gallery is empty</p>
                <p className="text-xs text-stone-400">Save collections to archive your favorite textile stories</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {collections.map((collection) => (
                <div 
                  key={collection.id}
                  className="group bg-white border border-stone-200 rounded-2xl overflow-hidden hover:border-amber-300 transition-all shadow-sm hover:shadow-md"
                >
                  <div className="p-4 flex gap-4">
                    <div className="w-24 grid grid-cols-2 gap-1 flex-shrink-0 bg-stone-50 p-1 rounded-lg border border-stone-100">
                      {collection.patterns.slice(0, 4).map((p, i) => (
                        <div key={p.id} className="aspect-square rounded-sm overflow-hidden bg-white">
                          <img src={p.url} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                        </div>
                      ))}
                      {collection.patterns.length < 4 && Array.from({ length: 4 - collection.patterns.length }).map((_, i) => (
                        <div key={i} className="aspect-square rounded-sm bg-stone-100" />
                      ))}
                    </div>
                    
                    <div className="flex-1 flex flex-col justify-between py-1">
                      <div>
                        <h3 className="font-serif font-bold text-stone-800 text-lg leading-tight mb-1">
                          {collection.name}
                        </h3>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1 text-[10px] text-stone-400 font-mono">
                            <Calendar size={12} />
                            {collection.timestamp}
                          </div>
                          <div className="flex items-center gap-1 text-[10px] text-amber-600 font-bold uppercase tracking-wider">
                            {collection.patterns.length} Prints
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2 mt-4">
                        <button 
                          onClick={() => onLoad(collection)}
                          className="flex-1 bg-stone-800 text-white py-2 rounded-lg text-xs font-bold hover:bg-stone-900 transition-all"
                        >
                          Restore Collection
                        </button>
                        <button 
                          onClick={() => onDelete(collection.id)}
                          className="p-2 text-stone-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                          title="Delete collection"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        
        <div className="p-6 border-t border-stone-200 bg-stone-50">
          <p className="text-[10px] text-stone-400 text-center uppercase tracking-widest font-bold">
            Archived collections are stored for the current session
          </p>
        </div>
      </div>
    </div>
  );
};

export default GalleryOverlay;
