# 网页摘要复制助手

一个简洁的 Chrome 扩展，通过右键菜单快速复制选中文本、网页标题和链接。

## 功能

- 选中网页文本后，右键点击「复制分享内容」
- 自动复制选中文本、页面标题和链接到剪贴板
- 支持普通 http/https 网页

## 输出格式

```
"选中的文字"

《页面标题》 (links: https://example.com)
```

## 安装

1. 下载或克隆本项目
2. 打开 Chrome，访问 `chrome://extensions/`
3. 开启右上角「开发者模式」
4. 点击「加载已解压的扩展程序」，选择本项目文件夹

## 文件结构

```
web-share-copy/
├── manifest.json           # 扩展配置
├── README.md
└── src/
    ├── assets/             # 图标资源
    ├── background/
    │   └── service-worker.js  # 后台服务
    └── options/
        ├── options.html
        ├── options.css
        └── options.js
```

## 权限说明

- `contextMenus` - 创建右键菜单项
- `storage` - 存储扩展设置
- `clipboardWrite` - 写入剪贴板
- `tabs` - 获取当前标签页信息
- `scripting` - 在页面中执行脚本
- `activeTab` - 访问当前活动标签页

## 许可证

MIT
