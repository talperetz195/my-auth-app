import React from 'react';

function BrandLogo({ size = 'normal' }) {
  const height =
    size === 'large' ? '105px' :
    size === 'small' ? '50px' :
    '56px';

  return (
    <img
      src="/images/logo.png"
      alt="WeddHub"
      style={{
        height,
        width: 'auto',
        maxWidth: '100%',
        objectFit: 'contain',
        alignSelf: 'center',
        display: 'block',
      }}
    />
  );
}

export default BrandLogo;
