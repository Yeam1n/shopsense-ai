import { Link } from 'react-router-dom';
import { Heart, Scale, ShoppingBag, Sparkles, Star, Store } from 'lucide-react';
import { money, imageUrl } from '../api';

export default function LuminaeProductCard({ product, onAdd, onWishlist, onCompare, compact = false }) {
  const discount = product.compare_at_price > product.price
    ? Math.round((1 - Number(product.price) / Number(product.compare_at_price)) * 100)
    : 0;
  const shopTarget = product.shop_slug || product.shop_id;

  return (
    <article className={`lm-product-card ${compact ? 'lm-product-card-compact' : ''}`}>
      <div className="lm-product-photo">
        <Link to={`/product/${product.id}`} aria-label={`View ${product.title}`}>
          <img src={imageUrl(product.image_url)} alt={product.title} loading="lazy" />
        </Link>
        {discount > 0 && <span className="lm-sale-badge">-{discount}%</span>}
        <button className="lm-card-icon lm-card-heart" onClick={() => onWishlist?.(product)} aria-label="Add to favourites"><Heart size={17}/></button>
        <div className="lm-card-actions">
          <button onClick={() => onAdd?.(product)}><ShoppingBag size={15}/> Add to basket</button>
          <button onClick={() => onCompare?.(product)} aria-label="Compare product"><Scale size={15}/></button>
        </div>
      </div>
      <div className="lm-product-copy">
        <div className="lm-product-kicker">
          <span>{product.category_name || 'Luminae edit'}</span>
          {Number(product.rating) > 0 && <span><Star size={12} fill="currentColor"/> {Number(product.rating).toFixed(1)}</span>}
        </div>
        <Link to={`/product/${product.id}`} className="lm-product-name">{product.title}</Link>

        {product.shop_name && (
          shopTarget ? (
            <Link
              to={`/shop?shop=${encodeURIComponent(shopTarget)}`}
              className="lm-product-shop"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', width: 'fit-content', padding: '2px 8px', borderRadius: '6px', background: '#f1f5f9', color: '#334155', fontSize: '11.5px', fontWeight: 600, textDecoration: 'none', marginTop: '2px' }}
              title={`Visit ${product.shop_name} store`}
            >
              <Store size={12} style={{ color: '#2563eb' }}/>
              <span>{product.shop_name}</span>
            </Link>
          ) : (
            <span className="lm-product-shop" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Store size={12}/> {product.shop_name}
            </span>
          )
        )}

        <div className="lm-product-price"><strong>{money(product.price)}</strong>{product.compare_at_price > product.price && <del>{money(product.compare_at_price)}</del>}</div>
        {product.match_score !== undefined && <span className="lm-match"><Sparkles size={12}/> {product.visual_match_type === 'exact_image' ? 'Identical image' : product.visual_match_type === 'near_duplicate' ? 'Near-identical image' : product.visual_match_type === 'clip' ? 'Visual similarity' : product.visual_match_type === 'visual_structure' ? 'Similar image layout' : product.visual_match_type === 'text_from_vision' ? 'Related product' : `${Math.round(product.match_score)}% AI match`}</span>}
      </div>
    </article>
  );
}