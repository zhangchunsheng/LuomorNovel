/**
 * LuomorNovel 主脚本
 *
 * @package LuomorNovel
 */

( function() {
	'use strict';

	// 全局工具对象
	window.luomorNovel = window.luomorNovel || {};

	/**
	 * 简单的 API 请求封装
	 */
	window.luomorNovel.api = {
		/**
		 * 基础 URL（确保尾部有斜杠）
		 */
		_base: function() {
			return luomorNovel.apiRoot.replace( /\/+$/, '' ) + '/';
		},

		/**
		 * GET 请求
		 */
		get: function( path, params ) {
			var url = this._base() + path;
			if ( params ) {
				url += '?' + Object.keys( params )
					.map( function( key ) {
						return encodeURIComponent( key ) + '=' + encodeURIComponent( params[ key ] );
					} )
					.join( '&' );
			}
			return fetch( url, {
				headers: {
					'X-WP-Nonce': luomorNovel.nonce
				}
			} ).then( function( res ) {
				if ( ! res.ok ) {
					throw new Error( 'HTTP ' + res.status );
				}
				return res.json();
			} );
		},

		/**
		 * POST 请求
		 */
		post: function( path, data ) {
			return fetch( this._base() + path, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'X-WP-Nonce': luomorNovel.nonce
				},
				body: JSON.stringify( data )
			} ).then( function( res ) {
				if ( ! res.ok ) {
					return res.json().then( function( err ) {
						throw new Error( err.message || 'HTTP ' + res.status );
					} );
				}
				return res.json();
			} );
		},

		/**
		 * DELETE 请求
		 */
		del: function( path ) {
			return fetch( this._base() + path, {
				method: 'DELETE',
				headers: {
					'X-WP-Nonce': luomorNovel.nonce
				}
			} ).then( function( res ) {
				if ( ! res.ok ) {
					throw new Error( 'HTTP ' + res.status );
				}
				return res.json();
			} );
		},

		/**
		 * PUT 请求
		 */
		put: function( path, data ) {
			return fetch( this._base() + path, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
					'X-WP-Nonce': luomorNovel.nonce
				},
				body: JSON.stringify( data )
			} ).then( function( res ) {
				if ( ! res.ok ) {
					throw new Error( 'HTTP ' + res.status );
				}
				return res.json();
			} );
		}
	};

	/**
	 * 显示通知消息
	 */
	window.luomorNovel.notify = function( message, type ) {
		type = type || 'info';
		var notice = document.createElement( 'div' );
		notice.className = 'luomor-notice luomor-notice-' + type;
		notice.textContent = message;
		notice.style.cssText = 'position:fixed;top:20px;right:20px;padding:12px 20px;border-radius:8px;background:' +
			( type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6' ) +
			';color:#fff;z-index:9999;font-size:14px;box-shadow:0 4px 12px rgba(0,0,0,0.15);transition:opacity 0.3s;';
		document.body.appendChild( notice );
		setTimeout( function() {
			notice.style.opacity = '0';
			setTimeout( function() {
				notice.remove();
			}, 300 );
		}, 3000 );
	};

	/**
	 * 暗色模式切换
	 */
	window.luomorNovel.toggleDarkMode = function() {
		document.body.classList.toggle( 'luomor-dark-mode' );
		var isDark = document.body.classList.contains( 'luomor-dark-mode' );
		localStorage.setItem( 'luomor-dark-mode', isDark ? '1' : '0' );
		syncDarkModeButtons();
	};

	/**
	 * 同步暗色模式按钮的可访问状态
	 */
	function syncDarkModeButtons() {
		var isDark = document.body.classList.contains( 'luomor-dark-mode' );
		document.querySelectorAll( '.luomor-dark-mode-btn button' ).forEach( function( button ) {
			button.setAttribute( 'aria-pressed', isDark ? 'true' : 'false' );
			button.setAttribute( 'title', isDark ? '切换到浅色模式' : '切换到暗色模式' );
		} );
	}

	// 初始化暗色模式
	( function() {
		var saved = localStorage.getItem( 'luomor-dark-mode' );
		if ( saved === '1' ) {
			document.body.classList.add( 'luomor-dark-mode' );
		}
	} )();

	// DOM 加载完成后初始化
	document.addEventListener( 'DOMContentLoaded', function() {
		// 暗色模式按钮
		var darkBtn = document.querySelector( '.luomor-dark-mode-btn' );
		if ( darkBtn ) {
			darkBtn.addEventListener( 'click', function( e ) {
				e.preventDefault();
				luomorNovel.toggleDarkMode();
			} );
		}

		// 字号切换按钮
		var fontBtn = document.querySelector( '.luomor-font-size-btn' );
		if ( fontBtn ) {
			var sizes = [ 'small', 'normal', 'medium', 'large', 'x-large' ];
			var sizeLabels = [ '小', '正常', '中', '大', '特大' ];
			var current = parseInt( localStorage.getItem( 'luomor-font-size' ) || '2', 10 );
			var content = document.querySelector( '.luomor-chapter-content' );
			var button = fontBtn.querySelector( 'button' );

			if ( isNaN( current ) || current < 0 || current >= sizes.length ) {
				current = 2;
			}

			var applyFontSize = function() {
				if ( content ) {
					content.classList.remove( 'luomor-font-' + sizes.join( ' luomor-font-' ) );
					content.classList.add( 'luomor-font-' + sizes[ current ] );
				}
				button.textContent = 'A' + ( current > 2 ? '+' : current < 2 ? '-' : '' );
				button.setAttribute( 'aria-label', '调整正文字号，当前' + sizeLabels[ current ] );
			};

			fontBtn.addEventListener( 'click', function( e ) {
				e.preventDefault();
				current = ( current + 1 ) % sizes.length;
				localStorage.setItem( 'luomor-font-size', current.toString() );
				applyFontSize();
			} );

			applyFontSize();
		}

		syncDarkModeButtons();

		// 小说详情页：返回链接
		var backLink = document.querySelector( '.luomor-novel-back-link' );
		if ( backLink ) {
			var novelTitle = document.querySelector( '.luomor-chapter-novel-link' );
			if ( novelTitle && novelTitle.dataset.novelUrl ) {
				backLink.href = novelTitle.dataset.novelUrl;
			}
		}
	} );

} )();
