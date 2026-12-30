import { Link } from 'react-router-dom';
import { Heart, Plus, Sparkles } from 'lucide-react';
import { money,imageUrl } from '../api';
export default function ProductCard({product,onAdd,onWishlist,onCompare,compareSelected=false}){
  return <article className="product-card">
    <div className="product-image-wrap"><Link to={`/product/${product.id}`}><img src={imageUrl(product.image_url)} alt={product.title}/></Link>
      {product.compare_at_price>product.price&&<span className="sale-tag">SPECIAL PRICE</span>}
      <button className={`heart-float ${product.wishlisted?'active':''}`} onClick={()=>onWishlist?.(product)} aria-label="Save to wishlist"><Heart size={18}/></button>
      <button className="quick-add" onClick={()=>onAdd?.(product)}><Plus size={16}/> Add to bag</button>
    </div>
    <div className="product-info"><div className="product-meta"><span>{product.category_name||'Curated find'}</span>{product.rating>0&&<span>★ {Number(product.rating).toFixed(1)}</span>}</div>
      <Link to={`/product/${product.id}`} className="product-title">{product.title}</Link>
      <div className="product-price"><strong>{money(product.price)}</strong>{product.compare_at_price>product.price&&<del>{money(product.compare_at_price)}</del>}</div>
      {product.match_score!==undefined&&<div className="match-pill"><Sparkles size={12}/> {Math.round(product.match_score)}% match</div>}
      {onCompare&&<label className="compare-check"><input type="checkbox" checked={compareSelected} onChange={()=>onCompare(product)}/> Compare</label>}
    </div>
  </article>;
}
